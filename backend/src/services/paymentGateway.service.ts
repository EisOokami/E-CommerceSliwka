import Stripe from "stripe";
import { ApiError } from "../utils/apiError.js";
import type { PaymentGateway } from "../types/types.js";

function stripe() {
    if (
        !process.env.STRIPE_KEY ||
        !/^(sk|rk)_test_[A-Za-z0-9]+$/.test(process.env.STRIPE_KEY)
    ) {
        throw new ApiError({
            statusCode: 503,
            message: "Checkout is temporarily unavailable",
        });
    }

    return new Stripe(process.env.STRIPE_KEY, {
        timeout: 10000,
        maxNetworkRetries: 1,
    });
}

function isPublicHttpsUrl(value: string): boolean {
    try {
        const parsed = new URL(value);
        const host = parsed.hostname.toLowerCase();

        return (
            parsed.protocol === "https:" &&
            host !== "localhost" &&
            host !== "127.0.0.1" &&
            host !== "::1" &&
            value.length <= 2048
        );
    } catch {
        return false;
    }
}

function resolveStripeImageUrl(
    fileUrl: string | undefined,
    frontendUrl: string,
): string | undefined {
    if (!fileUrl) {
        return undefined;
    }

    if (!fileUrl.startsWith("/")) {
        return isPublicHttpsUrl(fileUrl) ? fileUrl : undefined;
    }

    for (const base of [process.env.PUBLIC_API_URL, process.env.BACKEND_URL]) {
        if (base && isPublicHttpsUrl(base)) {
            const candidate = new URL(fileUrl, base).href;

            if (isPublicHttpsUrl(candidate)) {
                return candidate;
            }
        }
    }

    const publicHost = process.env.HOSTS?.split(",")
        .map((host) => host.trim())
        .find((host) => {
            const hostname = host.split(":")[0]?.toLowerCase();

            return (
                !!hostname &&
                hostname !== "localhost" &&
                hostname !== "127.0.0.1" &&
                hostname !== "::1"
            );
        });

    if (publicHost) {
        const candidate = `https://${publicHost}${fileUrl}`;

        if (isPublicHttpsUrl(candidate)) {
            return candidate;
        }
    }

    if (isPublicHttpsUrl(frontendUrl)) {
        const path = fileUrl.startsWith("/files/")
            ? `/media${fileUrl}`
            : fileUrl;
        const candidate = new URL(path, frontendUrl).href;

        if (isPublicHttpsUrl(candidate)) {
            return candidate;
        }
    }

    return undefined;
}

export const paymentGateway: PaymentGateway = {
    async create(input) {
        const frontend = process.env.FRONTEND_URL;

        if (!frontend) {
            throw new ApiError({
                statusCode: 503,
                message: "Checkout is temporarily unavailable",
            });
        }

        return stripe().checkout.sessions.create(
            {
                mode: "payment",
                automatic_tax: {
                    enabled: process.env.STRIPE_AUTOMATIC_TAX === "true",
                },
                billing_address_collection: "auto",
                client_reference_id: input.orderId,
                customer_email: input.email,
                expires_at: input.expiresAt,
                success_url: `${frontend}/success?session_id={CHECKOUT_SESSION_ID}`,
                cancel_url: `${frontend}/cancel?session_id={CHECKOUT_SESSION_ID}`,
                payment_method_types: ["card"],
                line_items: input.lines.map((line) => {
                    const imageUrl = resolveStripeImageUrl(
                        line.imageUrl,
                        frontend,
                    );

                    return {
                        quantity: 1,
                        price_data: {
                            currency: "usd",
                            unit_amount: line.amount,
                            product_data: {
                                name: line.name,
                                ...(imageUrl ? { images: [imageUrl] } : {}),
                            },
                        },
                    };
                }),
                shipping_address_collection: {
                    allowed_countries: [
                        "US",
                        "CA",
                        "GB",
                        "DE",
                        "FR",
                        "ES",
                        "IT",
                        "PL",
                        "UA",
                        "CZ",
                        "SK",
                        "NL",
                        "BE",
                        "AT",
                        "PT",
                        "IE",
                        "SE",
                        "DK",
                        "FI",
                        "NO",
                        "CH",
                        "AU",
                        "NZ",
                    ],
                },
                ...(process.env.STRIPE_SHIPPING_RATE_IDS
                    ? {
                          shipping_options:
                              process.env.STRIPE_SHIPPING_RATE_IDS.split(
                                  ",",
                              ).map((id) => ({ shipping_rate: id.trim() })),
                      }
                    : {}),
            },
            { idempotencyKey: input.orderId },
        );
    },
    retrieve: (id) => {
        return stripe().checkout.sessions.retrieve(id);
    },
    expire: (id) => {
        return stripe().checkout.sessions.expire(id);
    },
};
