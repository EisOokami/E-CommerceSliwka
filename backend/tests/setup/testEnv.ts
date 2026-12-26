import crypto from "node:crypto";

const deterministicKey = (seed: string) =>
    crypto.createHash("sha256").update(seed).digest("base64");

process.env.NODE_ENV = process.env.NODE_ENV || "test";
process.env.VITEST = "true";
process.env.PORT = process.env.PORT || "3001";
process.env.DATABASE_URL =
    process.env.DATABASE_URL ||
    "postgres://test:test@127.0.0.1:55432/sliwka_test";
process.env.JWT_ACCESS_SECRET =
    process.env.JWT_ACCESS_SECRET || "test-jwt-access-secret-at-least-32-chars";
process.env.JWT_REFRESH_SECRET =
    process.env.JWT_REFRESH_SECRET ||
    "test-jwt-refresh-secret-at-least-32-chars";
process.env.CSRF_SECRET =
    process.env.CSRF_SECRET || "test-csrf-secret-value-at-least-32-chars";
process.env.COOKIE_SECRET =
    process.env.COOKIE_SECRET || "test-cookie-secret-value-at-least-32-chars";
process.env.MFA_ENCRYPTION_KEY =
    process.env.MFA_ENCRYPTION_KEY || deterministicKey("ec-test-mfa-key");
process.env.EMAIL_ENCRYPTION_KEYS =
    process.env.EMAIL_ENCRYPTION_KEYS ||
    `1:${deterministicKey("ec-test-email-v1")}`;
process.env.EMAIL_ENCRYPTION_ACTIVE_KEY_VERSION =
    process.env.EMAIL_ENCRYPTION_ACTIVE_KEY_VERSION || "1";
process.env.EMAIL_BLIND_INDEX_KEY =
    process.env.EMAIL_BLIND_INDEX_KEY ||
    deterministicKey("ec-test-email-blind-key");
process.env.ADMIN_ORIGINS =
    process.env.ADMIN_ORIGINS || "http://localhost:3000";
process.env.CORS_URLS = process.env.CORS_URLS || "http://localhost:3000";
process.env.FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:3000";
process.env.HOSTS =
    process.env.HOSTS || "localhost:3001,127.0.0.1:3001,localhost,127.0.0.1";
process.env.TERMS_VERSION = process.env.TERMS_VERSION || "1.0";
process.env.PRIVACY_VERSION = process.env.PRIVACY_VERSION || "1.0";
process.env.STRIPE_KEY = process.env.STRIPE_KEY || "sk_test_dummy1234567890";
process.env.BFF_SHARED_SECRET =
    process.env.BFF_SHARED_SECRET ||
    "test-bff-shared-secret-value-32-bytes-min";
process.env.LOG_LEVEL = process.env.LOG_LEVEL || "silent";
