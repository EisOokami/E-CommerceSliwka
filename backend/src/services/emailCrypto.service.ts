import crypto from "node:crypto";
import { getEmailEncryptionConfig } from "../config/emailEncryption.js";

export interface EmailCryptoContext {
    readonly table: "users" | "admins";
    readonly column: "email" | "pending_email";
}

export interface EncryptedEmailRecord {
    readonly ciphertext: string;
    readonly nonce: string;
    readonly authTag: string;
    readonly keyVersion: number;
    readonly lookupHash: string;
}

export interface StoredEncryptedEmail {
    readonly ciphertext: string;
    readonly nonce: string;
    readonly authTag: string;
    readonly keyVersion: number;
}

export interface NullableStoredEncryptedEmail {
    readonly ciphertext: string | null;
    readonly nonce: string | null;
    readonly authTag: string | null;
    readonly keyVersion: number | null;
}

export interface EncryptedEmailColumns {
    emailCiphertext: string;
    emailNonce: string;
    emailAuthTag: string;
    emailKeyVersion: number;
    emailLookupHash: string;
}

export interface PendingEmailColumns {
    pendingEmailCiphertext: string | null;
    pendingEmailNonce: string | null;
    pendingEmailAuthTag: string | null;
    pendingEmailKeyVersion: number | null;
    pendingEmailLookupHash: string | null;
}

export class EmailCryptoError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "EmailCryptoError";
    }
}

function buildAad(context: EmailCryptoContext, keyVersion: number): Buffer {
    return Buffer.from(
        `ecommerce:${context.table}:${context.column}:v${keyVersion}`,
        "utf8",
    );
}

function decodeStrictBase64(value: string, expectedLength?: number): Buffer {
    if (
        typeof value !== "string" ||
        value.length === 0 ||
        !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(
            value,
        )
    ) {
        throw new EmailCryptoError("Malformed encrypted email payload");
    }

    const decoded = Buffer.from(value, "base64");

    if (
        decoded.length === 0 ||
        decoded.toString("base64") !== value ||
        (expectedLength !== undefined && decoded.length !== expectedLength)
    ) {
        throw new EmailCryptoError("Malformed encrypted email payload");
    }

    return decoded;
}

export function normalizeEmail(email: string): string {
    if (typeof email !== "string") {
        throw new EmailCryptoError("Invalid email value");
    }

    const normalized = email.trim().toLowerCase();

    if (!normalized) {
        throw new EmailCryptoError("Email value must not be empty");
    }

    return normalized;
}

export function createEmailLookupHash(email: string): string {
    const normalized = normalizeEmail(email);
    const { blindIndexKey } = getEmailEncryptionConfig();

    return crypto
        .createHmac("sha256", blindIndexKey)
        .update(normalized, "utf8")
        .digest("hex");
}

export function timingSafeEqualHash(
    firstHash: string,
    secondHash: string,
): boolean {
    if (
        !/^[0-9a-f]{64}$/.test(firstHash) ||
        !/^[0-9a-f]{64}$/.test(secondHash)
    ) {
        return false;
    }

    return crypto.timingSafeEqual(
        Buffer.from(firstHash, "hex"),
        Buffer.from(secondHash, "hex"),
    );
}

export function encryptEmail(
    email: string,
    context: EmailCryptoContext,
): EncryptedEmailRecord {
    const normalized = normalizeEmail(email);
    const config = getEmailEncryptionConfig();
    const nonce = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv(
        "aes-256-gcm",
        config.activeKey,
        nonce,
        {
            authTagLength: 16,
        },
    );

    cipher.setAAD(buildAad(context, config.activeKeyVersion));

    const ciphertext = Buffer.concat([
        cipher.update(normalized, "utf8"),
        cipher.final(),
    ]);
    const authTag = cipher.getAuthTag();

    if (authTag.length !== 16) {
        throw new EmailCryptoError("Failed to generate authentication tag");
    }

    return {
        ciphertext: ciphertext.toString("base64"),
        nonce: nonce.toString("base64"),
        authTag: authTag.toString("base64"),
        keyVersion: config.activeKeyVersion,
        lookupHash: createEmailLookupHash(normalized),
    };
}

export function decryptEmail(
    encrypted: StoredEncryptedEmail,
    context: EmailCryptoContext,
): string {
    if (
        !encrypted ||
        typeof encrypted.keyVersion !== "number" ||
        !Number.isInteger(encrypted.keyVersion) ||
        encrypted.keyVersion < 1
    ) {
        throw new EmailCryptoError("Invalid encrypted email metadata");
    }

    const config = getEmailEncryptionConfig();
    const key = config.keys.get(encrypted.keyVersion);

    if (!key) {
        throw new EmailCryptoError("Unknown email encryption key version");
    }

    const nonce = decodeStrictBase64(encrypted.nonce, 12);
    const authTag = decodeStrictBase64(encrypted.authTag, 16);
    const ciphertext = decodeStrictBase64(encrypted.ciphertext);

    try {
        const decipher = crypto.createDecipheriv("aes-256-gcm", key, nonce, {
            authTagLength: 16,
        });

        decipher.setAAD(buildAad(context, encrypted.keyVersion));
        decipher.setAuthTag(authTag);

        const plaintext = Buffer.concat([
            decipher.update(ciphertext),
            decipher.final(),
        ]).toString("utf8");

        if (!plaintext) {
            throw new EmailCryptoError("Decrypted email is empty");
        }

        return plaintext;
    } catch (error) {
        if (error instanceof EmailCryptoError) {
            throw error;
        }

        throw new EmailCryptoError("Failed to decrypt email");
    }
}

export function encryptEmailColumns(
    email: string,
    table: "users" | "admins",
): EncryptedEmailColumns {
    const encrypted = encryptEmail(email, { table, column: "email" });

    return {
        emailCiphertext: encrypted.ciphertext,
        emailNonce: encrypted.nonce,
        emailAuthTag: encrypted.authTag,
        emailKeyVersion: encrypted.keyVersion,
        emailLookupHash: encrypted.lookupHash,
    };
}

export function encryptPendingEmailColumns(email: string): PendingEmailColumns {
    const encrypted = encryptEmail(email, {
        table: "users",
        column: "pending_email",
    });

    return {
        pendingEmailCiphertext: encrypted.ciphertext,
        pendingEmailNonce: encrypted.nonce,
        pendingEmailAuthTag: encrypted.authTag,
        pendingEmailKeyVersion: encrypted.keyVersion,
        pendingEmailLookupHash: encrypted.lookupHash,
    };
}

export function clearedPendingEmailColumns(): PendingEmailColumns {
    return {
        pendingEmailCiphertext: null,
        pendingEmailNonce: null,
        pendingEmailAuthTag: null,
        pendingEmailKeyVersion: null,
        pendingEmailLookupHash: null,
    };
}

export function decryptOptionalEmail(
    encrypted: NullableStoredEncryptedEmail,
    context: EmailCryptoContext,
): string | null {
    const values = [
        encrypted.ciphertext,
        encrypted.nonce,
        encrypted.authTag,
        encrypted.keyVersion,
    ];
    const presentCount = values.filter(
        (value) => value !== null && value !== undefined,
    ).length;

    if (presentCount === 0) {
        return null;
    }

    if (
        presentCount !== 4 ||
        encrypted.ciphertext === null ||
        encrypted.nonce === null ||
        encrypted.authTag === null ||
        encrypted.keyVersion === null
    ) {
        throw new EmailCryptoError("Incomplete encrypted email record");
    }

    return decryptEmail(
        {
            ciphertext: encrypted.ciphertext,
            nonce: encrypted.nonce,
            authTag: encrypted.authTag,
            keyVersion: encrypted.keyVersion,
        },
        context,
    );
}
