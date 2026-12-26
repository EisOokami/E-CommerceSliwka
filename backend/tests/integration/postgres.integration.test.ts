import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import { existsSync } from "node:fs";
import path from "node:path";
import pg from "pg";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db, pool } from "../../src/db/index.js";
import {
    admins,
    carts,
    categories,
    coupons,
    files,
    orders,
    products,
    users,
} from "../../src/db/schema.js";
import {
    createOrder,
    confirm,
    cancelCheckout,
} from "../../src/services/orders.service.js";
import {
    createEmailLookupHash,
    encryptEmailColumns,
    decryptEmail,
} from "../../src/services/emailCrypto.service.js";
import { bootstrapAdmin } from "../../src/services/adminBootstrap.service.js";
import type { PaymentGateway, PaymentSession } from "../../src/types/types.js";
import { runEmailKeyRotation } from "../../src/cli/rotateEmailKeys.js";
import { resetEmailEncryptionConfigCache } from "../../src/config/emailEncryption.js";

function requireValue<T>(value: T | null | undefined, label: string): T {
    if (value === null || value === undefined) {
        throw new Error(`Expected ${label} to be defined`);
    }

    return value;
}

const dbUrl = requireValue(process.env.DATABASE_URL, "DATABASE_URL");

async function waitForPostgres(maxAttempts = 30) {
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
        try {
            const client = await pool.connect();

            await client.query("SELECT 1");

            client.release();

            return;
        } catch {
            await new Promise((resolve) => setTimeout(resolve, 500));
        }
    }

    throw new Error(`Postgres not reachable at ${dbUrl}`);
}

function makeMockGateway(overrides?: Partial<PaymentGateway>): {
    gateway: PaymentGateway;
    sessions: Map<string, PaymentSession>;
    expired: string[];
} {
    const sessions = new Map<string, PaymentSession>();
    const expired: string[] = [];
    const gateway: PaymentGateway = {
        create: async (input) => {
            const id = `cs_test_${crypto.randomBytes(6).toString("hex")}`;
            const total = input.lines.reduce(
                (sum, line) => sum + line.amount,
                0,
            );
            const expires_at = Math.floor(Date.now() / 1000) + 1800;
            const session: PaymentSession = {
                id,
                url: `https://checkout.stripe.test/${id}`,
                status: "open",
                payment_status: "unpaid",
                amount_total: total,
                currency: "usd",
                expires_at,
            };

            sessions.set(id, session);

            return { ...session };
        },
        retrieve: async (id) => {
            const session = sessions.get(id);

            if (!session) {
                throw new Error("Session not found");
            }

            return { ...session };
        },
        expire: async (id) => {
            expired.push(id);

            const session = sessions.get(id);

            if (session) {
                session.status = "expired";
            }

            return { id, status: "expired" };
        },
        ...overrides,
    };

    return { gateway, sessions, expired };
}

beforeAll(async () => {
    await waitForPostgres();

    const backendRoot = process.cwd();
    const baselineFile = path.join(
        backendRoot,
        "migrations/baseline/0000_initial.sql",
    );

    if (!existsSync(baselineFile)) {
        execFileSync("npx", ["tsx", "scripts/generate-baseline.mjs"], {
            cwd: backendRoot,
            stdio: "inherit",
            env: process.env,
        });
    }

    const adminClient = new pg.Client({ connectionString: dbUrl });

    await adminClient.connect();

    const { rows } = await adminClient.query<{ exists: string | null }>(
        "SELECT to_regclass('public.users') AS exists",
    );

    await adminClient.end();

    if (!rows[0]?.exists) {
        execFileSync("node", ["scripts/migrate.mjs", "--initialize"], {
            cwd: backendRoot,
            stdio: "inherit",
            env: process.env,
        });
    }

    if (rows[0]?.exists) {
        execFileSync("node", ["scripts/migrate.mjs"], {
            cwd: backendRoot,
            stdio: "inherit",
            env: process.env,
        });
    }

    await db
        .insert(categories)
        .values([
            { name: "Smartphones", slug: "smartphones" },
            { name: "Laptops", slug: "laptops" },
        ])
        .onConflictDoNothing();
});

afterAll(async () => {
    await pool.end();
});

describe("E-CommerceSliwka live PostgreSQL 18 integration", () => {
    it("enforces case-insensitive UNIQUE email blind index on users", async () => {
        const email = `uniq-${crypto.randomUUID()}@example.com`;
        const columns1 = encryptEmailColumns(email, "users");
        const columns2 = encryptEmailColumns(email.toUpperCase(), "users");

        expect(columns1.emailNonce).not.toBe(columns2.emailNonce);
        expect(columns1.emailLookupHash).toBe(columns2.emailLookupHash);

        await db.insert(users).values({
            username: `user-${crypto.randomBytes(4).toString("hex")}`,
            ...columns1,
            agreeToTermsAndPrivacy: true,
            confirmed: true,
        });

        await expect(
            db.insert(users).values({
                username: `user-${crypto.randomBytes(4).toString("hex")}`,
                ...columns2,
                agreeToTermsAndPrivacy: true,
                confirmed: true,
            }),
        ).rejects.toThrow();
    });

    it("creates order with coupon math, reserves stock atomically, confirms once, and blocks double checkout", async () => {
        const email = `buyer-${crypto.randomUUID()}@example.com`;
        const [insertedUser] = await db
            .insert(users)
            .values({
                username: `buyer-${crypto.randomBytes(4).toString("hex")}`,
                ...encryptEmailColumns(email, "users"),
                agreeToTermsAndPrivacy: true,
                confirmed: true,
            })
            .returning();
        const user = requireValue(insertedUser, "inserted user");

        const [insertedImage] = await db
            .insert(files)
            .values({
                filename: `phone-${crypto.randomBytes(3).toString("hex")}.png`,
                fileUrl: "/files/test-phone.png",
                mimeType: "image/png",
                sizeBytes: 128,
            })
            .returning();
        const image = requireValue(insertedImage, "inserted image");

        const [insertedProduct] = await db
            .insert(products)
            .values({
                imageId: image.id,
                name: "Test Phone",
                slug: `phone-${crypto.randomBytes(4).toString("hex")}`,
                price: "100.00",
                discountedPrice: null,
                isDiscount: false,
                quantity: 3,
                inStock: true,
                visibility: "visible",
                category: "Smartphones",
                description: "Integration test product",
            })
            .returning();
        const product = requireValue(insertedProduct, "inserted product");

        const [insertedCoupon] = await db
            .insert(coupons)
            .values({
                code: `SAVE${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
                kind: "percentage",
                amount: 10,
                currency: "usd",
                minimumMinor: 5000,
                usageLimit: 10,
                enabled: true,
            })
            .returning();
        const coupon = requireValue(insertedCoupon, "inserted coupon");

        const [insertedCartItem] = await db
            .insert(carts)
            .values({
                userId: user.id,
                productId: product.id,
                quantity: 2,
            })
            .returning();
        const cartItem = requireValue(insertedCartItem, "inserted cart item");

        const { gateway, sessions } = makeMockGateway();
        const created = await createOrder(
            user.id,
            {
                cartItems: [
                    {
                        id: cartItem.id,
                        quantity: 2,
                        user: { id: user.id },
                        product: { id: product.id },
                    },
                ],
                couponCode: coupon.code,
            },
            gateway,
        );
        const sessionId = created.stripeSession.id;

        const [afterReserve] = await db
            .select()
            .from(products)
            .where(eq(products.id, product.id));

        expect(afterReserve?.quantity).toBe(1);

        const [orderRow] = await db
            .select()
            .from(orders)
            .where(eq(orders.stripeId, sessionId));

        expect(orderRow?.totalMinor).toBe(18000);
        expect(orderRow?.stockReserved).toBe(true);

        const session = requireValue(sessions.get(sessionId), "mock session");

        session.status = "complete";
        session.payment_status = "paid";

        const confirm1 = await confirm(user.id, sessionId, gateway);
        const confirm2 = await confirm(user.id, sessionId, gateway);

        expect(confirm1.isSuccess).toBe(true);
        expect(confirm2.isSuccess).toBe(true);

        const cancelPaid = await cancelCheckout(user.id, sessionId, gateway);

        expect(cancelPaid.isCancelled).toBe(false);
    });

    it("restocks inventory on cancelCheckout and handles concurrent stock contention safely", async () => {
        const [insertedUser1] = await db
            .insert(users)
            .values({
                username: `r1-${crypto.randomBytes(4).toString("hex")}`,
                ...encryptEmailColumns(
                    `r1-${crypto.randomUUID()}@example.com`,
                    "users",
                ),
                agreeToTermsAndPrivacy: true,
                confirmed: true,
            })
            .returning();
        const [insertedUser2] = await db
            .insert(users)
            .values({
                username: `r2-${crypto.randomBytes(4).toString("hex")}`,
                ...encryptEmailColumns(
                    `r2-${crypto.randomUUID()}@example.com`,
                    "users",
                ),
                agreeToTermsAndPrivacy: true,
                confirmed: true,
            })
            .returning();
        const user1 = requireValue(insertedUser1, "inserted user 1");
        const user2 = requireValue(insertedUser2, "inserted user 2");

        const [insertedLaptopImage] = await db
            .insert(files)
            .values({
                filename: `laptop-${crypto.randomBytes(3).toString("hex")}.png`,
                fileUrl: "/files/test-laptop.png",
                mimeType: "image/png",
                sizeBytes: 128,
            })
            .returning();
        const laptopImage = requireValue(
            insertedLaptopImage,
            "inserted laptop image",
        );

        const [insertedProduct] = await db
            .insert(products)
            .values({
                imageId: laptopImage.id,
                name: "Limited Laptop",
                slug: `lap-${crypto.randomBytes(4).toString("hex")}`,
                price: "500.00",
                quantity: 1,
                inStock: true,
                visibility: "visible",
                category: "Laptops",
                description: "Race test",
            })
            .returning();
        const product = requireValue(insertedProduct, "inserted product");

        const [insertedCart1] = await db
            .insert(carts)
            .values({ userId: user1.id, productId: product.id, quantity: 1 })
            .returning();
        const [insertedCart2] = await db
            .insert(carts)
            .values({ userId: user2.id, productId: product.id, quantity: 1 })
            .returning();
        const cart1 = requireValue(insertedCart1, "inserted cart 1");
        const cart2 = requireValue(insertedCart2, "inserted cart 2");

        const { gateway } = makeMockGateway();
        const results = await Promise.allSettled([
            createOrder(
                user1.id,
                {
                    cartItems: [
                        {
                            id: cart1.id,
                            quantity: 1,
                            user: { id: user1.id },
                            product: { id: product.id },
                        },
                    ],
                },
                gateway,
            ),
            createOrder(
                user2.id,
                {
                    cartItems: [
                        {
                            id: cart2.id,
                            quantity: 1,
                            user: { id: user2.id },
                            product: { id: product.id },
                        },
                    ],
                },
                gateway,
            ),
        ]);

        const fulfilled = results.filter(
            (result) => result.status === "fulfilled",
        );
        const rejected = results.filter(
            (result) => result.status === "rejected",
        );

        expect(fulfilled.length).toBe(1);
        expect(rejected.length).toBe(1);

        const winner = requireValue(fulfilled[0], "fulfilled order result");
        const winnerUserId =
            results[0]?.status === "fulfilled" ? user1.id : user2.id;
        const cancelled = await cancelCheckout(
            winnerUserId,
            winner.value.stripeSession.id,
            gateway,
        );

        expect(cancelled.isCancelled).toBe(true);

        const [afterCancel] = await db
            .select()
            .from(products)
            .where(eq(products.id, product.id));

        expect(afterCancel?.quantity).toBe(1);
        expect(afterCancel?.inStock).toBe(true);
    });

    it("bootstraps super admin with encrypted email and rotates keys v1 -> v2 on live Postgres", async () => {
        const existingAdmins = await db.select({ id: admins.id }).from(admins);

        if (existingAdmins.length === 0) {
            const admin = await bootstrapAdmin({
                email: "Super.Admin@Example.com",
                fullName: "Super Admin",
                password: "StrongPassword1!",
            });

            expect(admin.email).toBe("super.admin@example.com");

            const [insertedRow] = await db
                .select()
                .from(admins)
                .where(eq(admins.id, admin.id));
            const row = requireValue(insertedRow, "bootstrapped admin row");

            expect(row.emailLookupHash).toBe(
                createEmailLookupHash("super.admin@example.com"),
            );
            expect(
                decryptEmail(
                    {
                        ciphertext: row.emailCiphertext,
                        nonce: row.emailNonce,
                        authTag: row.emailAuthTag,
                        keyVersion: row.emailKeyVersion,
                    },
                    { table: "admins", column: "email" },
                ),
            ).toBe("super.admin@example.com");
        }

        if (existingAdmins.length > 0) {
            await db.insert(admins).values({
                ...encryptEmailColumns(
                    `rot-${crypto.randomUUID()}@example.com`,
                    "admins",
                ),
                fullName: "Rotation Admin",
                role: "admin",
                passwordHash: "hash-not-used-in-rotation",
            });
        }

        const originalKeys = requireValue(
            process.env.EMAIL_ENCRYPTION_KEYS,
            "EMAIL_ENCRYPTION_KEYS",
        );
        const originalActiveKeyVersion = requireValue(
            process.env.EMAIL_ENCRYPTION_ACTIVE_KEY_VERSION,
            "EMAIL_ENCRYPTION_ACTIVE_KEY_VERSION",
        );
        const keyV2 = crypto.randomBytes(32).toString("base64");

        try {
            process.env.EMAIL_ENCRYPTION_KEYS = `${originalKeys},2:${keyV2}`;
            process.env.EMAIL_ENCRYPTION_ACTIVE_KEY_VERSION = "2";
            resetEmailEncryptionConfigCache();

            const summary = await runEmailKeyRotation(pool, {
                dryRun: false,
                batchSize: 50,
            });

            expect(summary.targetKeyVersion).toBe(2);
            expect(summary.usersRotated).toBeGreaterThanOrEqual(1);
            expect(summary.adminsRotated).toBeGreaterThanOrEqual(1);
        } finally {
            process.env.EMAIL_ENCRYPTION_KEYS = originalKeys;
            process.env.EMAIL_ENCRYPTION_ACTIVE_KEY_VERSION =
                originalActiveKeyVersion;
            resetEmailEncryptionConfigCache();
        }
    });
});
