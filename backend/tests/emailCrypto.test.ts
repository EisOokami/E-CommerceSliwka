import crypto from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
    loadEmailEncryptionConfig,
    resetEmailEncryptionConfigCache,
    validateEmailEncryptionConfig,
} from "../src/config/emailEncryption.js";
import {
    EmailCryptoError,
    clearedPendingEmailColumns,
    createEmailLookupHash,
    decryptEmail,
    decryptOptionalEmail,
    encryptEmail,
    encryptEmailColumns,
    encryptPendingEmailColumns,
    normalizeEmail,
    timingSafeEqualHash,
} from "../src/services/emailCrypto.service.js";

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
        EMAIL_ENCRYPTION_KEYS_FILE: process.env.EMAIL_ENCRYPTION_KEYS_FILE,
        EMAIL_BLIND_INDEX_KEY_FILE: process.env.EMAIL_BLIND_INDEX_KEY_FILE,
    };

    setEnv({
        EMAIL_ENCRYPTION_KEYS: `1:${keyV1}`,
        EMAIL_ENCRYPTION_ACTIVE_KEY_VERSION: "1",
        EMAIL_BLIND_INDEX_KEY: blindKey,
        EMAIL_ENCRYPTION_KEYS_FILE: undefined,
        EMAIL_BLIND_INDEX_KEY_FILE: undefined,
    });
    validateEmailEncryptionConfig();
});

afterEach(() => setEnv(savedEnv));

describe("E-CommerceSliwka email cryptography", () => {
    it("round-trips encrypt and decrypt with normalization", () => {
        const context = { table: "users", column: "email" } as const;
        const encrypted = encryptEmail(
            "  Alice.Smith+Shop@Example.COM ",
            context,
        );

        expect(encrypted.keyVersion).toBe(1);
        expect(Buffer.from(encrypted.nonce, "base64").length).toBe(12);
        expect(Buffer.from(encrypted.authTag, "base64").length).toBe(16);
        expect(encrypted.lookupHash).toMatch(/^[0-9a-f]{64}$/);
        expect(decryptEmail(encrypted, context)).toBe(
            "alice.smith+shop@example.com",
        );
    });

    it("produces distinct ciphertexts and nonces when encrypting the same email twice", () => {
        const context = { table: "users", column: "email" } as const;
        const first = encryptEmail("user@example.com", context);
        const second = encryptEmail("user@example.com", context);

        expect(first.nonce).not.toBe(second.nonce);
        expect(first.ciphertext).not.toBe(second.ciphertext);
        expect(first.lookupHash).toBe(second.lookupHash);
    });

    it("fails authentication on tampered ciphertext, authTag, nonce, or AAD context", () => {
        const context = { table: "users", column: "email" } as const;
        const encrypted = encryptEmail("victim@example.com", context);

        const badCipher = Buffer.from(encrypted.ciphertext, "base64");

        badCipher[0] = (badCipher[0] ?? 0) ^ 0x01;

        expect(() =>
            decryptEmail(
                { ...encrypted, ciphertext: badCipher.toString("base64") },
                context,
            ),
        ).toThrow(EmailCryptoError);

        const badTag = Buffer.from(encrypted.authTag, "base64");

        badTag[0] = (badTag[0] ?? 0) ^ 0x01;

        expect(() =>
            decryptEmail(
                { ...encrypted, authTag: badTag.toString("base64") },
                context,
            ),
        ).toThrow(EmailCryptoError);

        const badNonce = Buffer.from(encrypted.nonce, "base64");

        badNonce[0] = (badNonce[0] ?? 0) ^ 0x01;

        expect(() =>
            decryptEmail(
                { ...encrypted, nonce: badNonce.toString("base64") },
                context,
            ),
        ).toThrow(EmailCryptoError);

        expect(() =>
            decryptEmail(encrypted, {
                table: "users",
                column: "pending_email",
            }),
        ).toThrow(EmailCryptoError);
        expect(() =>
            decryptEmail(encrypted, { table: "admins", column: "email" }),
        ).toThrow(EmailCryptoError);
    });

    it("fails decryption with an incorrect key or malformed metadata", () => {
        const context = { table: "users", column: "email" } as const;
        const encrypted = encryptEmail("secret@example.com", context);

        expect(() =>
            decryptEmail({ ...encrypted, keyVersion: 0 }, context),
        ).toThrow(EmailCryptoError);
        expect(() =>
            decryptEmail({ ...encrypted, ciphertext: "not!base64" }, context),
        ).toThrow(EmailCryptoError);

        setEnv({
            EMAIL_ENCRYPTION_KEYS: `1:${generateKey()}`,
            EMAIL_ENCRYPTION_ACTIVE_KEY_VERSION: "1",
            EMAIL_BLIND_INDEX_KEY: blindKey,
        });

        expect(() => decryptEmail(encrypted, context)).toThrow(
            EmailCryptoError,
        );
    });

    it("handles optional/nullable encrypted email payloads safely", () => {
        const context = { table: "users", column: "pending_email" } as const;

        expect(
            decryptOptionalEmail(
                {
                    ciphertext: null,
                    nonce: null,
                    authTag: null,
                    keyVersion: null,
                },
                context,
            ),
        ).toBeNull();

        expect(() =>
            decryptOptionalEmail(
                {
                    ciphertext: crypto.randomBytes(16).toString("base64"),
                    nonce: null,
                    authTag: null,
                    keyVersion: 1,
                },
                context,
            ),
        ).toThrow(/Incomplete encrypted email record/);
        expect(() =>
            decryptEmail(
                {
                    ciphertext: "!!!not-base64!!!",
                    nonce: crypto.randomBytes(12).toString("base64"),
                    authTag: crypto.randomBytes(16).toString("base64"),
                    keyVersion: 1,
                },
                context,
            ),
        ).toThrow(EmailCryptoError);
        expect(() =>
            loadEmailEncryptionConfig({
                EMAIL_ENCRYPTION_KEYS: `1:${keyV1}`,
                EMAIL_ENCRYPTION_ACTIVE_KEY_VERSION: "1",
                EMAIL_BLIND_INDEX_KEY: "",
            }),
        ).toThrow(/EMAIL_BLIND_INDEX_KEY/);
        expect(() =>
            loadEmailEncryptionConfig({
                EMAIL_ENCRYPTION_KEYS: `1:${keyV1}`,
                EMAIL_ENCRYPTION_ACTIVE_KEY_VERSION: "1",
                EMAIL_BLIND_INDEX_KEY: blindKey,
                EMAIL_BLIND_INDEX_KEY_FILE: "/tmp/conflict",
            }),
        ).toThrow();
    });

    it("fails startup validation on missing, invalid, duplicate, conflicting, or reused keys", () => {
        expect(() =>
            loadEmailEncryptionConfig({
                EMAIL_ENCRYPTION_ACTIVE_KEY_VERSION: "1",
                EMAIL_BLIND_INDEX_KEY: blindKey,
            }),
        ).toThrow();
        expect(() =>
            loadEmailEncryptionConfig({
                EMAIL_ENCRYPTION_KEYS: `1:${keyV1}`,
                EMAIL_BLIND_INDEX_KEY: blindKey,
            }),
        ).toThrow();
        expect(() =>
            loadEmailEncryptionConfig({
                EMAIL_ENCRYPTION_KEYS: `1:short`,
                EMAIL_ENCRYPTION_ACTIVE_KEY_VERSION: "1",
                EMAIL_BLIND_INDEX_KEY: blindKey,
            }),
        ).toThrow();
        expect(() =>
            loadEmailEncryptionConfig({
                EMAIL_ENCRYPTION_KEYS: `1:${keyV1},1:${keyV2}`,
                EMAIL_ENCRYPTION_ACTIVE_KEY_VERSION: "1",
                EMAIL_BLIND_INDEX_KEY: blindKey,
            }),
        ).toThrow();
        expect(() =>
            loadEmailEncryptionConfig({
                EMAIL_ENCRYPTION_KEYS: `1:${keyV1}`,
                EMAIL_ENCRYPTION_ACTIVE_KEY_VERSION: "2",
                EMAIL_BLIND_INDEX_KEY: blindKey,
            }),
        ).toThrow();
        expect(() =>
            loadEmailEncryptionConfig({
                EMAIL_ENCRYPTION_KEYS: `1:${blindKey}`,
                EMAIL_ENCRYPTION_ACTIVE_KEY_VERSION: "1",
                EMAIL_BLIND_INDEX_KEY: blindKey,
            }),
        ).toThrow();
        expect(() =>
            loadEmailEncryptionConfig({
                EMAIL_ENCRYPTION_KEYS: `invalid-entry`,
                EMAIL_ENCRYPTION_ACTIVE_KEY_VERSION: "1",
                EMAIL_BLIND_INDEX_KEY: blindKey,
            }),
        ).toThrow();
        expect(() =>
            loadEmailEncryptionConfig({
                EMAIL_ENCRYPTION_KEYS: `0:${keyV1}`,
                EMAIL_ENCRYPTION_ACTIVE_KEY_VERSION: "1",
                EMAIL_BLIND_INDEX_KEY: blindKey,
            }),
        ).toThrow();
        expect(() =>
            loadEmailEncryptionConfig({
                EMAIL_ENCRYPTION_KEYS: `1:${keyV1}`,
                EMAIL_ENCRYPTION_KEYS_FILE: "/tmp/does-not-matter",
                EMAIL_ENCRYPTION_ACTIVE_KEY_VERSION: "1",
                EMAIL_BLIND_INDEX_KEY: blindKey,
            }),
        ).toThrow();
        expect(() =>
            loadEmailEncryptionConfig({
                EMAIL_ENCRYPTION_KEYS_FILE: "/tmp/nonexistent-secret-xyz",
                EMAIL_ENCRYPTION_ACTIVE_KEY_VERSION: "1",
                EMAIL_BLIND_INDEX_KEY: blindKey,
            }),
        ).toThrow();
    });

    it("supports key versioning, rotation, old-key decryption, retirement, and *_FILE secrets", () => {
        const context = { table: "admins", column: "email" } as const;
        const encryptedV1 = encryptEmail("admin@example.com", context);

        setEnv({
            EMAIL_ENCRYPTION_KEYS: `1:${keyV1},2:${keyV2}`,
            EMAIL_ENCRYPTION_ACTIVE_KEY_VERSION: "2",
            EMAIL_BLIND_INDEX_KEY: blindKey,
        });

        expect(decryptEmail(encryptedV1, context)).toBe("admin@example.com");

        const encryptedV2 = encryptEmail(
            decryptEmail(encryptedV1, context),
            context,
        );

        expect(encryptedV2.keyVersion).toBe(2);
        expect(encryptedV2.lookupHash).toBe(encryptedV1.lookupHash);

        setEnv({
            EMAIL_ENCRYPTION_KEYS: `2:${keyV2}`,
            EMAIL_ENCRYPTION_ACTIVE_KEY_VERSION: "2",
            EMAIL_BLIND_INDEX_KEY: blindKey,
        });

        expect(() => decryptEmail(encryptedV1, context)).toThrow(
            EmailCryptoError,
        );
        expect(decryptEmail(encryptedV2, context)).toBe("admin@example.com");

        const directory = mkdtempSync(path.join(tmpdir(), "sliwka-secret-"));

        try {
            const keyringPath = path.join(directory, "email_keys");
            const blindPath = path.join(directory, "email_blind");
            const emptyPath = path.join(directory, "empty");

            writeFileSync(keyringPath, `2:${keyV2}\n`, { mode: 0o600 });
            writeFileSync(blindPath, `${blindKey}\n`, { mode: 0o600 });
            writeFileSync(emptyPath, "   \n", { mode: 0o600 });

            const config = loadEmailEncryptionConfig({
                EMAIL_ENCRYPTION_KEYS_FILE: keyringPath,
                EMAIL_ENCRYPTION_ACTIVE_KEY_VERSION: "2",
                EMAIL_BLIND_INDEX_KEY_FILE: blindPath,
            });

            expect(config.activeKeyVersion).toBe(2);

            expect(() =>
                loadEmailEncryptionConfig({
                    EMAIL_ENCRYPTION_KEYS_FILE: emptyPath,
                    EMAIL_ENCRYPTION_ACTIVE_KEY_VERSION: "2",
                    EMAIL_BLIND_INDEX_KEY_FILE: blindPath,
                }),
            ).toThrow();
        } finally {
            rmSync(directory, { recursive: true, force: true });
        }
    });

    it("normalizes consistently, builds column sets, and rejects invalid/empty emails", () => {
        expect(normalizeEmail("  Jane.Doe+promo@Gmail.COM ")).toBe(
            "jane.doe+promo@gmail.com",
        );
        expect(() => normalizeEmail("   ")).toThrow(EmailCryptoError);
        expect(() => normalizeEmail(null as unknown as string)).toThrow(
            EmailCryptoError,
        );

        const hash1 = createEmailLookupHash("  Jane.Doe+promo@Gmail.COM ");
        const hash2 = createEmailLookupHash("jane.doe+promo@gmail.com");
        const hash3 = createEmailLookupHash("janedoe@gmail.com");
        const plainSha = crypto
            .createHash("sha256")
            .update("jane.doe+promo@gmail.com")
            .digest("hex");

        expect(timingSafeEqualHash(hash1, hash2)).toBe(true);
        expect(timingSafeEqualHash(hash1, hash3)).toBe(false);
        expect(timingSafeEqualHash(hash1, "not-a-hash")).toBe(false);
        expect(timingSafeEqualHash(hash1, `${hash1}00`)).toBe(false);
        expect(timingSafeEqualHash(hash1, `x${hash1}`)).toBe(false);
        expect(timingSafeEqualHash("not-hex", hash2)).toBe(false);
        expect(hash1).not.toBe(plainSha);

        const context = { table: "users", column: "email" } as const;
        const valid = encryptEmail("strict@example.com", context);

        expect(() =>
            decryptEmail(
                { ...valid, ciphertext: `x${valid.ciphertext}` },
                context,
            ),
        ).toThrow(EmailCryptoError);
        expect(() =>
            decryptEmail(
                { ...valid, ciphertext: `${valid.ciphertext}!` },
                context,
            ),
        ).toThrow(EmailCryptoError);
        expect(() =>
            decryptEmail(
                { ...valid, nonce: crypto.randomBytes(11).toString("base64") },
                context,
            ),
        ).toThrow(EmailCryptoError);
        expect(() =>
            decryptEmail(
                {
                    ...valid,
                    authTag: crypto.randomBytes(15).toString("base64"),
                },
                context,
            ),
        ).toThrow(EmailCryptoError);
        expect(() =>
            decryptEmail({ ...valid, ciphertext: "" }, context),
        ).toThrow(EmailCryptoError);
        expect(() =>
            decryptEmail({ ...valid, keyVersion: 1.5 }, context),
        ).toThrow(EmailCryptoError);
        expect(() =>
            loadEmailEncryptionConfig({
                EMAIL_ENCRYPTION_KEYS: `1:${crypto.randomBytes(16).toString("base64")}`,
                EMAIL_ENCRYPTION_ACTIVE_KEY_VERSION: "1",
                EMAIL_BLIND_INDEX_KEY: blindKey,
            }),
        ).toThrow();
        expect(() =>
            loadEmailEncryptionConfig({
                EMAIL_ENCRYPTION_KEYS: `1:${keyV1}`,
                EMAIL_ENCRYPTION_ACTIVE_KEY_VERSION: "abc",
                EMAIL_BLIND_INDEX_KEY: blindKey,
            }),
        ).toThrow();
        expect(() =>
            loadEmailEncryptionConfig({
                EMAIL_ENCRYPTION_KEYS: `1:${keyV1}`,
                EMAIL_ENCRYPTION_ACTIVE_KEY_VERSION: "1",
                EMAIL_BLIND_INDEX_KEY: crypto
                    .randomBytes(16)
                    .toString("base64"),
            }),
        ).toThrow();

        const userColumns = encryptEmailColumns(" Test@Example.com ", "users");

        expect(userColumns.emailKeyVersion).toBe(1);

        const pendingColumns = encryptPendingEmailColumns(
            "new+tag@example.com",
        );

        expect(pendingColumns.pendingEmailCiphertext).toBeTruthy();

        const cleared = clearedPendingEmailColumns();

        expect(cleared.pendingEmailCiphertext).toBeNull();
        expect(cleared.pendingEmailLookupHash).toBeNull();
    });
});
