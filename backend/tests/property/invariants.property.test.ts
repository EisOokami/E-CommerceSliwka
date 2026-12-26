import { describe, expect, it } from "vitest";
import * as fastCheck from "fast-check";
import {
    decryptEmail,
    encryptEmail,
    normalizeEmail,
} from "../../src/services/emailCrypto.service.js";

function allocateCouponDiscount(
    lineAmounts: number[],
    discount: number,
): number[] {
    const subtotal = lineAmounts.reduce((sum, amount) => sum + amount, 0);
    let running = 0;
    let allocated = 0;

    return lineAmounts.map((amount) => {
        running += amount;

        const share = Math.floor((discount * running) / subtotal) - allocated;

        allocated += share;

        return amount - share;
    });
}

describe("Property-based invariants (fast-check)", () => {
    it("cumulative-floor coupon allocation conserves exact total and keeps lines non-negative", () => {
        fastCheck.assert(
            fastCheck.property(
                fastCheck.array(fastCheck.integer({ min: 1, max: 500_000 }), {
                    minLength: 1,
                    maxLength: 30,
                }),
                fastCheck.integer({ min: 0, max: 100 }),
                (amounts, percentage) => {
                    const subtotal = amounts.reduce(
                        (sum, amount) => sum + amount,
                        0,
                    );
                    const discount = Math.min(
                        subtotal,
                        Math.floor((subtotal * percentage) / 100),
                    );
                    const finalLines = allocateCouponDiscount(
                        amounts,
                        discount,
                    );
                    const finalTotal = finalLines.reduce(
                        (sum, amount) => sum + amount,
                        0,
                    );

                    expect(finalTotal).toBe(subtotal - discount);

                    for (const line of finalLines) {
                        expect(line).toBeGreaterThanOrEqual(0);
                    }
                },
            ),
            { numRuns: 200 },
        );
    });

    it("AES-256-GCM email encryption round-trips any normalized non-empty email string", () => {
        const context = { table: "users", column: "email" } as const;

        fastCheck.assert(
            fastCheck.property(
                fastCheck
                    .tuple(
                        fastCheck.stringMatching(/^[a-zA-Z0-9._+-]{1,25}$/),
                        fastCheck.stringMatching(/^[a-zA-Z0-9-]{1,20}$/),
                        fastCheck.constantFrom("com", "org", "pl", "ua", "dev"),
                    )
                    .map(
                        ([local, domain, topLevelDomain]) =>
                            `  ${local}@${domain}.${topLevelDomain}  `,
                    ),
                (rawEmail) => {
                    const normalized = normalizeEmail(rawEmail);
                    const encrypted = encryptEmail(rawEmail, context);

                    expect(decryptEmail(encrypted, context)).toBe(normalized);
                    expect(encrypted.nonce.length).toBeGreaterThan(0);
                },
            ),
            { numRuns: 100 },
        );
    });
});
