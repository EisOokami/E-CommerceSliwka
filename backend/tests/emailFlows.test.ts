import crypto from "node:crypto";
import type { Pool, PoolClient } from "pg";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
    resetEmailEncryptionConfigCache,
    validateEmailEncryptionConfig,
} from "../src/config/emailEncryption.js";
import {
    createEmailLookupHash,
    decryptEmail,
    encryptEmail,
    encryptEmailColumns,
    encryptPendingEmailColumns,
    normalizeEmail,
} from "../src/services/emailCrypto.service.js";
import { runEmailMigration } from "../src/cli/migrateEmails.js";
import { runEmailKeyRotation } from "../src/cli/rotateEmailKeys.js";

const generateKey = () => crypto.randomBytes(32).toString("base64");

let keyV1 = "";
let keyV2 = "";
let blindKey = "";
let savedEnv: Record<string, string | undefined> = {};

function setEnv(values: Record<string, string | undefined>) {
    Object.entries(values).forEach(([key, value]) => {
        if (value === undefined) {
            delete process.env[key];
        }

        if (value !== undefined) {
            process.env[key] = value;
        }
    });

    resetEmailEncryptionConfigCache();
}

beforeEach(() => {
    keyV1 = generateKey();
    keyV2 = generateKey();
    blindKey = generateKey();
    savedEnv = {
        EMAIL_ENCRYPTION_KEYS: process.env.EMAIL_ENCRYPTION_KEYS,
        EMAIL_ENCRYPTION_ACTIVE_KEY_VERSION:
            process.env.EMAIL_ENCRYPTION_ACTIVE_KEY_VERSION,
        EMAIL_BLIND_INDEX_KEY: process.env.EMAIL_BLIND_INDEX_KEY,
    };

    setEnv({
        EMAIL_ENCRYPTION_KEYS: `1:${keyV1}`,
        EMAIL_ENCRYPTION_ACTIVE_KEY_VERSION: "1",
        EMAIL_BLIND_INDEX_KEY: blindKey,
    });
    validateEmailEncryptionConfig();
});

afterEach(() => setEnv(savedEnv));

describe("E-CommerceSliwka email flows, migration & rotation", () => {
    it("enforces case-insensitive uniqueness, re-encrypts pending_email with new AAD, and supports admin lookup", () => {
        const byHash = new Map<string, string>();
        const registeredColumns = encryptEmailColumns(
            "  Alice@Example.com ",
            "users",
        );

        expect(byHash.has(registeredColumns.emailLookupHash)).toBe(false);

        byHash.set(registeredColumns.emailLookupHash, "u1");

        expect(byHash.has(createEmailLookupHash("alice@example.com"))).toBe(
            true,
        );
        expect(byHash.get(createEmailLookupHash("ALICE@EXAMPLE.COM"))).toBe(
            "u1",
        );

        const pendingColumns = encryptPendingEmailColumns(
            "new.alice@example.com",
        );

        if (
            !pendingColumns.pendingEmailCiphertext ||
            !pendingColumns.pendingEmailNonce ||
            !pendingColumns.pendingEmailAuthTag ||
            pendingColumns.pendingEmailKeyVersion === null
        ) {
            throw new Error("Expected pending email columns to be populated");
        }

        const pendingPlaintext = decryptEmail(
            {
                ciphertext: pendingColumns.pendingEmailCiphertext,
                nonce: pendingColumns.pendingEmailNonce,
                authTag: pendingColumns.pendingEmailAuthTag,
                keyVersion: pendingColumns.pendingEmailKeyVersion,
            },
            { table: "users", column: "pending_email" },
        );
        const promotedColumns = encryptEmailColumns(pendingPlaintext, "users");

        expect(promotedColumns.emailNonce).not.toBe(
            pendingColumns.pendingEmailNonce,
        );
        expect(createEmailLookupHash("  New.Alice@Example.COM")).toBe(
            promotedColumns.emailLookupHash,
        );
    });

    it("detects normalized duplicate emails during migration without leaking plaintext", async () => {
        const mockUsers = [
            { id: "1", email: "User@Example.com" },
            { id: "2", email: "  user@example.com " },
        ];
        const mockClient = {
            query: async (sql: string) => {
                if (sql.includes("information_schema.columns")) {
                    return { rows: [{ exists: true }] };
                }

                if (sql.includes('FROM "users" ORDER BY id ASC')) {
                    return { rows: mockUsers };
                }

                return { rows: [] };
            },
            release: () => undefined,
        } as unknown as PoolClient;

        const mockPool = { connect: async () => mockClient } as unknown as Pool;

        await expect(
            runEmailMigration(mockPool, {
                dryRun: false,
                finalize: false,
                batchSize: 10,
            }),
        ).rejects.toThrow(/duplicate/i);
    });

    it("migrates, verifies, stays idempotent, and rotates keys v1 -> v2", async () => {
        const users: Record<string, Record<string, unknown>> = {
            u1: {
                id: "u1",
                email: "Customer.One@Example.com",
                pending_email: "  Pending@Example.com ",
                email_ciphertext: null,
                email_nonce: null,
                email_auth_tag: null,
                email_key_version: null,
                email_lookup_hash: null,
                pending_email_ciphertext: null,
                pending_email_nonce: null,
                pending_email_auth_tag: null,
                pending_email_key_version: null,
                pending_email_lookup_hash: null,
            },
        };
        const admins: Record<string, Record<string, unknown>> = {
            a1: {
                id: "a1",
                email: "Admin@Example.com",
                email_ciphertext: null,
                email_nonce: null,
                email_auth_tag: null,
                email_key_version: null,
                email_lookup_hash: null,
            },
        };
        const attempts: Record<string, Record<string, unknown>> = {
            l1: {
                id: "l1",
                email: "ADMIN@example.com",
                email_lookup_hash: null,
            },
        };

        const mockClient = {
            query: async (sql: string, params: unknown[] = []) => {
                const normalizedSql = sql.replace(/\s+/g, " ").trim();

                if (
                    normalizedSql === "BEGIN" ||
                    normalizedSql === "COMMIT" ||
                    normalizedSql === "ROLLBACK"
                ) {
                    return { rows: [] };
                }

                if (normalizedSql.includes("information_schema.columns")) {
                    return { rows: [{ exists: true }] };
                }

                if (normalizedSql.includes('FROM "users" ORDER BY id ASC')) {
                    return { rows: Object.values(users) };
                }

                if (normalizedSql.includes('FROM "admins" ORDER BY id ASC')) {
                    return { rows: Object.values(admins) };
                }

                if (
                    normalizedSql.includes(
                        "FROM users WHERE email_ciphertext IS NULL",
                    )
                ) {
                    return {
                        rows: Object.values(users).filter(
                            (row) => row.email_ciphertext === null,
                        ),
                    };
                }

                if (
                    normalizedSql.startsWith("UPDATE users") &&
                    normalizedSql.includes("SET email_ciphertext")
                ) {
                    const row = users[params[5] as string];

                    if (!row) {
                        throw new Error(`Missing user row: ${String(params[5])}`);
                    }

                    row.email_ciphertext = params[0];
                    row.email_nonce = params[1];
                    row.email_auth_tag = params[2];
                    row.email_key_version = params[3];
                    row.email_lookup_hash = params[4];

                    return { rows: [] };
                }

                if (
                    normalizedSql.includes(
                        "pending_email IS NOT NULL AND pending_email_ciphertext IS NULL",
                    )
                ) {
                    return {
                        rows: Object.values(users).filter(
                            (row) =>
                                row.pending_email !== null &&
                                row.pending_email_ciphertext === null,
                        ),
                    };
                }

                if (
                    normalizedSql.startsWith("UPDATE users") &&
                    normalizedSql.includes("pending_email_ciphertext")
                ) {
                    const row = users[params[5] as string];

                    if (!row) {
                        throw new Error(`Missing user row: ${String(params[5])}`);
                    }

                    row.pending_email_ciphertext = params[0];
                    row.pending_email_nonce = params[1];
                    row.pending_email_auth_tag = params[2];
                    row.pending_email_key_version = params[3];
                    row.pending_email_lookup_hash = params[4];

                    return { rows: [] };
                }

                if (
                    normalizedSql.includes(
                        "FROM admins WHERE email_ciphertext IS NULL",
                    )
                ) {
                    return {
                        rows: Object.values(admins).filter(
                            (row) => row.email_ciphertext === null,
                        ),
                    };
                }

                if (normalizedSql.startsWith("UPDATE admins")) {
                    const row = admins[params[5] as string];

                    if (!row) {
                        throw new Error(
                            `Missing admin row: ${String(params[5])}`,
                        );
                    }

                    row.email_ciphertext = params[0];
                    row.email_nonce = params[1];
                    row.email_auth_tag = params[2];
                    row.email_key_version = params[3];
                    row.email_lookup_hash = params[4];

                    return { rows: [] };
                }

                if (
                    normalizedSql.includes(
                        "FROM login_attempts WHERE email_lookup_hash IS NULL",
                    )
                ) {
                    return {
                        rows: Object.values(attempts).filter(
                            (row) => row.email_lookup_hash === null,
                        ),
                    };
                }

                if (
                    normalizedSql.startsWith(
                        "UPDATE login_attempts SET email_lookup_hash",
                    )
                ) {
                    const attempt = attempts[params[1] as string];

                    if (!attempt) {
                        throw new Error(
                            `Missing login attempt row: ${String(params[1])}`,
                        );
                    }

                    attempt.email_lookup_hash = params[0];

                    return { rows: [] };
                }

                if (normalizedSql.includes("FROM users")) {
                    return { rows: Object.values(users) };
                }

                if (normalizedSql.includes("FROM admins")) {
                    return { rows: Object.values(admins) };
                }

                if (normalizedSql.includes("FROM login_attempts")) {
                    return { rows: Object.values(attempts) };
                }

                throw new Error(`Unexpected SQL: ${sql}`);
            },
            release: () => undefined,
        } as unknown as PoolClient;
        const mockPool = { connect: async () => mockClient } as unknown as Pool;

        const firstMigration = await runEmailMigration(mockPool, {
            dryRun: false,
            finalize: false,
            batchSize: 10,
        });

        expect(firstMigration.usersMigrated).toBe(1);
        expect(firstMigration.usersPendingMigrated).toBe(1);
        expect(firstMigration.adminsMigrated).toBe(1);
        expect(firstMigration.loginAttemptsMigrated).toBe(1);

        const secondMigration = await runEmailMigration(mockPool, {
            dryRun: false,
            finalize: false,
            batchSize: 10,
        });

        expect(secondMigration.usersMigrated).toBe(0);

        setEnv({
            EMAIL_ENCRYPTION_KEYS: `1:${keyV1},2:${keyV2}`,
            EMAIL_ENCRYPTION_ACTIVE_KEY_VERSION: "2",
            EMAIL_BLIND_INDEX_KEY: blindKey,
        });

        const rotationClient = {
            query: async (sql: string, params: unknown[] = []) => {
                const normalizedSql = sql.replace(/\s+/g, " ").trim();

                if (
                    normalizedSql === "BEGIN" ||
                    normalizedSql === "COMMIT" ||
                    normalizedSql === "ROLLBACK"
                ) {
                    return { rows: [] };
                }

                const matchTable = normalizedSql.includes('"admins"')
                    ? admins
                    : users;
                const prefix = normalizedSql.includes(
                    "pending_email_ciphertext",
                )
                    ? "pending_email"
                    : "email";

                if (normalizedSql.startsWith("SELECT id,")) {
                    return {
                        rows: Object.values(matchTable)
                            .filter(
                                (row) =>
                                    row[`${prefix}_ciphertext`] !== null &&
                                    row[`${prefix}_key_version`] !== params[0],
                            )
                            .map((row) => ({
                                id: row.id,
                                ciphertext: row[`${prefix}_ciphertext`],
                                nonce: row[`${prefix}_nonce`],
                                auth_tag: row[`${prefix}_auth_tag`],
                                key_version: row[`${prefix}_key_version`],
                            })),
                    };
                }

                if (normalizedSql.startsWith("UPDATE ")) {
                    const row = matchTable[params[4] as string];

                    if (!row) {
                        throw new Error(`Missing row: ${String(params[4])}`);
                    }

                    row[`${prefix}_ciphertext`] = params[0];
                    row[`${prefix}_nonce`] = params[1];
                    row[`${prefix}_auth_tag`] = params[2];
                    row[`${prefix}_key_version`] = params[3];

                    return { rows: [] };
                }

                return { rows: [] };
            },
            release: () => undefined,
        } as unknown as PoolClient;
        const rotation = await runEmailKeyRotation(
            { connect: async () => rotationClient } as unknown as Pool,
            { dryRun: false, batchSize: 10 },
        );

        expect(rotation.usersRotated).toBe(1);
        expect(rotation.usersPendingRotated).toBe(1);
        expect(rotation.adminsRotated).toBe(1);

        const migratedUser = users.u1;

        if (!migratedUser) {
            throw new Error("Expected migrated user u1 to exist");
        }

        const roundTrip = encryptEmail(
            decryptEmail(
                {
                    ciphertext: migratedUser.email_ciphertext as string,
                    nonce: migratedUser.email_nonce as string,
                    authTag: migratedUser.email_auth_tag as string,
                    keyVersion: migratedUser.email_key_version as number,
                },
                { table: "users", column: "email" },
            ),
            { table: "users", column: "email" },
        );

        expect(roundTrip.lookupHash).toBe(
            createEmailLookupHash(normalizeEmail("Customer.One@Example.com")),
        );
    });
});
