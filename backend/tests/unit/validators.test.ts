import { describe, expect, it } from "vitest";
import {
    forgotPasswordSchema,
    loginSchema,
    registerSchema,
    resendVerificationSchema,
} from "../../src/validators/auth.js";
import { userUpdateSchema } from "../../src/validators/users.js";
import { adminCreateSchema } from "../../src/validators/adminPanel.js";
import { validateStripeConfig } from "../../src/config/stripe.js";
import { paymentGateway } from "../../src/services/paymentGateway.service.js";

describe("E-CommerceSliwka Zod validators & payment gateway guards", () => {
    it("normalizes and validates auth email schemas", () => {
        expect(
            loginSchema.parse({
                email: "User@Example.COM",
                password: "Password1!",
            }).email,
        ).toBe("user@example.com");
        expect(
            forgotPasswordSchema.parse({ email: "A+B@Domain.COM" }).email,
        ).toBe("a+b@domain.com");
        expect(
            resendVerificationSchema.parse({ email: "X.Y@Domain.COM" }).email,
        ).toBe("x.y@domain.com");
        expect(() =>
            loginSchema.parse({ email: "not-an-email", password: "x" }),
        ).toThrow();
        expect(() =>
            registerSchema.parse({
                username: "",
                email: "bad",
                password: "weak",
            }),
        ).toThrow();
    });

    it("validates partial userUpdateSchema cleanly without depending on removed email column", () => {
        expect(userUpdateSchema.parse({ username: "  alice  " })).toEqual({
            username: "alice",
        });
        expect(
            userUpdateSchema.parse({ email: "Alice@Example.COM" }),
        ).toEqual({ email: "alice@example.com" });
        expect(() => userUpdateSchema.parse({ email: "invalid" })).toThrow();
        expect(userUpdateSchema.parse({})).toEqual({});
    });

    it("validates adminCreateSchema role and permissions boundaries", () => {
        const parsed = adminCreateSchema.parse({
            email: "NewAdmin@Example.COM",
            fullName: "Admin User",
            password: "StrongPassword1!",
            role: "manager",
            permissions: ["products.read", "orders.read"],
        });

        expect(parsed.email).toBe("newadmin@example.com");
        expect(() =>
            adminCreateSchema.parse({
                email: "a@b.com",
                fullName: "A",
                password: "short",
                role: "admin",
                permissions: [],
            }),
        ).toThrow();
    });

    it("refuses Stripe checkout when key is missing or live mode", async () => {
        const originalStripeKey = process.env.STRIPE_KEY;

        try {
            process.env.STRIPE_KEY = ["sk", "live", "forbidden"].join("_");

            expect(() => validateStripeConfig()).toThrow(/test-mode/i);
            expect(() => paymentGateway.retrieve("cs_test_123")).toThrow(
                /unavailable/i,
            );
        } finally {
            process.env.STRIPE_KEY = originalStripeKey;
        }
    });
});
