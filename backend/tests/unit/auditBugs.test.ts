import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

describe("Audit bug regression checks (E-CommerceSliwka)", () => {
    it("adminPanel.service.ts checks `!id` (not `id`) when creating a new admin", () => {
        const filePath = path.resolve(
            process.cwd(),
            "src/services/adminPanel.service.ts",
        );
        const source = readFileSync(filePath, "utf8");

        expect(source).not.toMatch(
            /if\s*\(\s*operation === "create"\s*&&\s*id\s*&&\s*passwordHash\s*\)/,
        );
        expect(source).toMatch(
            /if\s*\(\s*operation === "create"\s*&&\s*!id\s*&&\s*passwordHash\s*\)/,
        );
    });

    it("frontend middleware falls through to refresh after 401 instead of returning 503", () => {
        const middlewarePath = path.resolve(
            process.cwd(),
            "../frontend/src/middleware.ts",
        );
        const source = readFileSync(middlewarePath, "utf8");

        expect(source).toMatch(
            /if\s*\(\s*session\.status !== 401\s*&&\s*!session\.ok\s*\)/,
        );
    });
});
