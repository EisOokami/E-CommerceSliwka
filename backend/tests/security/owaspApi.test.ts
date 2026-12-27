import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../../src/app.js";

const HOST = "localhost:3001";

describe("E-CommerceSliwka API middleware, negative & OWASP security tests", () => {
    it("sets Helmet security headers and hides X-Powered-By", async () => {
        const response = await request(app)
            .get("/api/products/search")
            .set("Host", HOST);

        expect(response.headers["x-powered-by"]).toBeUndefined();
        expect(response.headers["x-content-type-options"]).toBe("nosniff");
        expect(response.headers["x-frame-options"]).toBeDefined();
    });

    it("rejects unauthorized Host headers", async () => {
        const response = await request(app)
            .get("/api/products")
            .set("Host", "evil.example.com");

        expect(response.status).toBe(403);
    });

    it("returns 400 on malformed JSON without leaking stack traces", async () => {
        const response = await request(app)
            .post("/api/auth/login")
            .set("Host", HOST)
            .set("Content-Type", "application/json")
            .send("{bad json");

        expect(response.status).toBe(400);
        expect(JSON.stringify(response.body)).not.toMatch(
            /SyntaxError|node_modules|at /,
        );
    });

    it("rejects oversized storefront JSON payloads (> 10kb) with 413", async () => {
        const response = await request(app)
            .post("/api/auth/login")
            .set("Host", HOST)
            .set("Content-Type", "application/json")
            .send({ email: "a@example.com", password: "x".repeat(12_000) });

        expect(response.status).toBe(413);
    });

    it("blocks unauthenticated access to protected customer and admin endpoints", async () => {
        const customerChecks = [
            request(app).get("/api/users/me").set("Host", HOST),
            request(app).get("/api/carts").set("Host", HOST),
            request(app).get("/api/orders").set("Host", HOST),
            request(app).get("/api/wishlists").set("Host", HOST),
            request(app).get("/api/admin/auth/me").set("Host", HOST),
            request(app).get("/api/admin/dashboard").set("Host", HOST),
        ];
        const results = await Promise.all(customerChecks);

        for (const response of results) {
            expect(response.status).toBe(401);
        }
    });

    it("enforces Origin and double-submit CSRF on admin mutations", async () => {
        const noOrigin = await request(app)
            .post("/api/admin/auth/login")
            .set("Host", HOST)
            .send({ email: "admin@example.com", password: "Password1!" });

        expect(noOrigin.status).toBe(403);

        const badOrigin = await request(app)
            .post("/api/admin/auth/login")
            .set("Host", HOST)
            .set("Origin", "https://evil.example.com")
            .send({ email: "admin@example.com", password: "Password1!" });

        expect(badOrigin.status).toBe(403);

        const noCsrf = await request(app)
            .post("/api/admin/auth/login")
            .set("Host", HOST)
            .set("Origin", "http://localhost:3000")
            .send({ email: "admin@example.com", password: "Password1!" });

        expect(noCsrf.status).toBe(403);
    });

    it("issues signed admin CSRF cookie from GET /api/admin/auth/csrf", async () => {
        const response = await request(app)
            .get("/api/admin/auth/csrf")
            .set("Host", HOST)
            .set("Origin", "http://localhost:3000");

        expect(response.status).toBe(200);
        expect(typeof response.body.csrfToken).toBe("string");
        expect(response.headers["cache-control"]).toContain("no-store");
    });

    it("prevents path traversal on static /files route", async () => {
        const response = await request(app)
            .get("/files/..%2F..%2Fpackage.json")
            .set("Host", HOST);

        expect([400, 403, 404]).toContain(response.status);
    });

    it("rejects invalid JWT Bearer tokens cleanly with 401", async () => {
        const invalidToken = [
            Buffer.from('{"alg":"HS256"}').toString("base64url"),
            "invalid",
            "sig",
        ].join(".");
        const response = await request(app)
            .get("/api/users/me")
            .set("Host", HOST)
            .set("Authorization", `Bearer ${invalidToken}`);

        expect(response.status).toBe(401);
    });
});
