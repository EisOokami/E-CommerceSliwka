import { describe, expect, it } from "vitest";
import { validateAdminConfig } from "../../src/config/admin.js";
import { legalVersions } from "../../src/config/legal.js";
import { validateStripeConfig } from "../../src/config/stripe.js";
import { generateCsrfToken, verifyCsrfToken } from "../../src/utils/csrf.js";
import {
    allPermissions,
    permissions,
    roleImplicitPermissions,
} from "../../src/utils/permissions.js";
import { decryptSecret, encryptSecret } from "../../src/utils/auth/adminMfa.js";
import { bffClientIp } from "../../src/middlewares/clientIp.middleware.js";
import {
    issueCsrfCookie,
    verifyCsrf,
} from "../../src/middlewares/csrf.middleware.js";
import {
    rateLimitAudit,
    securityAudit,
} from "../../src/middlewares/securityAudit.middleware.js";
import type { NextFunction, Request, Response } from "express";
import crypto from "node:crypto";
import { EventEmitter } from "node:events";

function createMockResponse() {
    const headers = new Map<string, string>();
    const cookies = new Map<string, unknown>();
    const emitter = new EventEmitter();
    const response = Object.assign(emitter, {
        statusCode: 200,
        body: undefined as unknown,
        setHeader: (key: string, value: string) =>
            headers.set(key.toLowerCase(), value),
        getHeader: (key: string) => headers.get(key.toLowerCase()),
        cookie: (key: string, value: unknown) => cookies.set(key, value),
        status(code: number) {
            this.statusCode = code;

            return this;
        },
        json(payload: unknown) {
            this.body = payload;

            return this;
        },
    });

    return {
        response: response as unknown as Response & {
            statusCode: number;
            body: unknown;
        },
        cookies,
        headers,
    };
}

describe("Security utilities & config validators", () => {
    it("generates and verifies HMAC CSRF tokens and rejects tampering", () => {
        const token = generateCsrfToken();

        expect(verifyCsrfToken(token)).toBe(true);
        expect(verifyCsrfToken(undefined)).toBe(false);
        expect(verifyCsrfToken("invalid")).toBe(false);
        expect(verifyCsrfToken(".")).toBe(false);
        expect(verifyCsrfToken(".sig")).toBe(false);
        expect(verifyCsrfToken("raw.")).toBe(false);
        expect(
            verifyCsrfToken(
                `${token.slice(0, -1)}${token.endsWith("a") ? "b" : "a"}`,
            ),
        ).toBe(false);
        expect(verifyCsrfToken(`${token}00`)).toBe(false);
    });

    it("encrypts and decrypts admin MFA secrets with AES-256-GCM", () => {
        const secret = "JBSWY3DPEHPK3PXP";
        const encrypted1 = encryptSecret(secret);
        const encrypted2 = encryptSecret(secret);

        expect(encrypted1).not.toBe(encrypted2);
        expect(decryptSecret(encrypted1)).toBe(secret);
        expect(decryptSecret(encrypted2)).toBe(secret);
        expect(() => decryptSecret("bad:payload")).toThrow();

        const parts = encrypted1.split(":");
        const tampered = `${parts[0]}:${parts[1]}:${Buffer.from("corrupted").toString("base64")}`;

        expect(() => decryptSecret(tampered)).toThrow();
    });

    it("validates admin config, requiring HTTPS origins in production", () => {
        const validEnv: NodeJS.ProcessEnv = {
            NODE_ENV: "production",
            COOKIE_SECRET: "a".repeat(32),
            MFA_ENCRYPTION_KEY: crypto.randomBytes(32).toString("base64"),
            ADMIN_ORIGINS: "https://admin.example.com",
        };

        expect(validateAdminConfig(validEnv).ADMIN_ORIGINS).toBe(
            "https://admin.example.com",
        );

        expect(() =>
            validateAdminConfig({
                ...validEnv,
                ADMIN_ORIGINS: "http://admin.example.com",
            }),
        ).toThrow(/HTTPS/i);

        expect(() =>
            validateAdminConfig({
                ...validEnv,
                ADMIN_ORIGINS: "https://admin.example.com/path",
            }),
        ).toThrow(/exact origins/i);

        expect(() =>
            validateAdminConfig({ ...validEnv, COOKIE_SECRET: "short" }),
        ).toThrow(/Invalid admin configuration/i);

        expect(() =>
            validateAdminConfig({
                ...validEnv,
                MFA_ENCRYPTION_KEY: "not-base64",
            }),
        ).toThrow(/Invalid admin configuration/i);
    });

    it("validates Stripe test-mode key only and rejects live keys", () => {
        const originalStripeKey = process.env.STRIPE_KEY;

        try {
            process.env.STRIPE_KEY = ["sk", "test", "abc123"].join("_");

            expect(() => validateStripeConfig()).not.toThrow();

            process.env.STRIPE_KEY = ["rk", "test", "abc123"].join("_");

            expect(() => validateStripeConfig()).not.toThrow();

            process.env.STRIPE_KEY = "";

            expect(() => validateStripeConfig()).not.toThrow();

            process.env.STRIPE_KEY = ["sk", "live", "danger123"].join("_");

            expect(() => validateStripeConfig()).toThrow(/test-mode/i);
        } finally {
            process.env.STRIPE_KEY = originalStripeKey;
        }
    });

    it("validates legal versions", () => {
        const originalTermsVersion = process.env.TERMS_VERSION;
        const originalPrivacyVersion = process.env.PRIVACY_VERSION;

        try {
            expect(legalVersions()).toEqual({
                terms: originalTermsVersion,
                privacy: originalPrivacyVersion,
            });

            delete process.env.TERMS_VERSION;

            expect(() => legalVersions()).toThrow();
        } finally {
            process.env.TERMS_VERSION = originalTermsVersion;
            process.env.PRIVACY_VERSION = originalPrivacyVersion;
        }
    });

    it("enforces RBAC permission definitions", () => {
        expect(roleImplicitPermissions.super_admin).toBe("ALL");
        expect(roleImplicitPermissions.admin).toEqual([]);
        expect(roleImplicitPermissions.manager).toEqual([]);
        expect(roleImplicitPermissions.support).toEqual([]);
        expect(allPermissions).toContain(permissions.ADMINS_MANAGE);
        expect(allPermissions.length).toBe(Object.keys(permissions).length);
    });

    it("handles CSRF middleware issue and verify", () => {
        const { response, cookies } = createMockResponse();
        const issueRequest = { cookies: {} } as unknown as Request;
        let nextCalled = false;

        issueCsrfCookie(issueRequest, response, () => {
            nextCalled = true;
        });

        expect(nextCalled).toBe(true);

        const issuedToken = cookies.get("csrfToken") as string;

        expect(verifyCsrfToken(issuedToken)).toBe(true);

        let getPassed = false;

        verifyCsrf(
            { method: "GET", cookies: {}, headers: {} } as unknown as Request,
            response,
            () => {
                getPassed = true;
            },
        );

        expect(getPassed).toBe(true);

        const failedResponse = createMockResponse();

        verifyCsrf(
            {
                method: "POST",
                cookies: {},
                headers: {},
                log: { warn: () => undefined },
            } as unknown as Request,
            failedResponse.response,
            (() => {
                throw new Error("should not call next");
            }) as NextFunction,
        );

        expect(failedResponse.response.statusCode).toBe(403);

        let postPassed = false;

        verifyCsrf(
            {
                method: "POST",
                cookies: { csrfToken: issuedToken },
                headers: { "x-csrf-token": issuedToken },
                log: { warn: () => undefined },
            } as unknown as Request,
            createMockResponse().response,
            () => {
                postPassed = true;
            },
        );

        expect(postPassed).toBe(true);
    });

    it("strips spoofed client IP headers when BFF secret is invalid and trusts when valid", () => {
        const warn = () => undefined;
        const createRequest = (headers: Record<string, string>) => {
            const requestHeaders: Record<string, string> = { ...headers };

            return {
                headers: requestHeaders,
                ip: "10.0.0.1",
                log: { warn },
                get: (name: string) => requestHeaders[name.toLowerCase()],
            };
        };
        const spoofedRequest = createRequest({
            "x-client-ip": "203.0.113.5",
            "x-bff-secret": "wrong",
        });

        bffClientIp(
            spoofedRequest as unknown as Request,
            createMockResponse().response,
            () => undefined,
        );

        expect(spoofedRequest.headers["x-client-ip"]).toBeUndefined();
        expect(spoofedRequest.headers["x-bff-secret"]).toBeUndefined();
        expect(spoofedRequest.ip).toBe("10.0.0.1");

        const bffSharedSecret = process.env.BFF_SHARED_SECRET;

        if (!bffSharedSecret) {
            throw new Error("BFF_SHARED_SECRET is required");
        }

        const validRequest = createRequest({
            "x-client-ip": "203.0.113.9",
            "x-bff-secret": bffSharedSecret,
        });

        bffClientIp(
            validRequest as unknown as Request,
            createMockResponse().response,
            () => undefined,
        );

        expect(validRequest.headers["x-client-ip"]).toBeUndefined();
        expect(validRequest.ip).toBe("203.0.113.9");
    });

    it("flags suspicious payloads in securityAudit and logs 429 in rateLimitAudit without blocking", () => {
        const logged: unknown[] = [];
        const auditRequest = {
            query: { q: "1' OR 1=1 --" },
            body: { name: "<script>alert(1)</script>" },
            path: "/api/../etc/passwd",
            method: "POST",
            ip: "127.0.0.1",
            get: () => "sqlmap/1.7",
            log: { warn: (entry: unknown) => logged.push(entry) },
        } as unknown as Request & { flaggedSuspicious?: boolean };

        let passed = false;

        securityAudit()(auditRequest, createMockResponse().response, () => {
            passed = true;
        });

        expect(passed).toBe(true);
        expect(auditRequest.flaggedSuspicious).toBe(true);
        expect(logged.length).toBeGreaterThan(0);

        const rateLimitLogs: unknown[] = [];
        const rateLimitResponse = createMockResponse();

        rateLimitResponse.response.statusCode = 429;

        rateLimitAudit(
            {
                ip: "127.0.0.1",
                baseUrl: "/api/auth",
                route: { path: "/login" },
                log: { warn: (entry: unknown) => rateLimitLogs.push(entry) },
            } as unknown as Request,
            rateLimitResponse.response,
            () => undefined,
        );

        (rateLimitResponse.response as unknown as EventEmitter).emit("finish");

        expect(rateLimitLogs.length).toBe(1);
    });
});
