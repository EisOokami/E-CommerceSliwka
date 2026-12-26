import { and, eq, gt, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { adminRateLimits, loginAttempts } from "../db/schema.js";
import { ApiError } from "../utils/apiError.js";
import { hashToken } from "../utils/auth/adminSessionPolicy.js";
import { createEmailLookupHash } from "./emailCrypto.service.js";

export const reserveIp = async (ip: string, time: number) => {
    const resetAt = new Date(Date.now() + time);
    const [row] = await db
        .insert(adminRateLimits)
        .values({ key: "ip:" + hashToken(ip), count: 1, resetAt })
        .onConflictDoUpdate({
            target: adminRateLimits.key,
            set: {
                count: sql`case when ${adminRateLimits.resetAt} <= now() then 1 else ${adminRateLimits.count} + 1 end`,
                resetAt: sql`case when ${adminRateLimits.resetAt} <= now() then ${resetAt} else ${adminRateLimits.resetAt} end`,
            },
        })
        .returning();

    return row;
};

export const getRecentFailureCountByHash = async (emailLookupHash: string) => {
    const [row] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(loginAttempts)
        .where(
            and(
                eq(loginAttempts.emailLookupHash, emailLookupHash),
                eq(loginAttempts.success, false),
                gt(loginAttempts.createdAt, new Date(Date.now() - 15 * 60000)),
            ),
        );

    return row && row.count ? row.count : 0;
};

export const getRecentFailureCount = async (email: string) => {
    return await getRecentFailureCountByHash(createEmailLookupHash(email));
};

export const isLockedOutByHash = async (emailLookupHash: string) => {
    const failures = await getRecentFailureCountByHash(emailLookupHash);

    return failures >= 8;
};

export const isLockedOut = async (email: string) => {
    return await isLockedOutByHash(createEmailLookupHash(email));
};

export const reserveAccountByHash = async (emailLookupHash: string) => {
    const resetAt = new Date(Date.now() + 15 * 60000);
    const [row] = await db
        .insert(adminRateLimits)
        .values({ key: "account:" + emailLookupHash, count: 1, resetAt })
        .onConflictDoUpdate({
            target: adminRateLimits.key,
            set: {
                count: sql`case when ${adminRateLimits.resetAt} <= now() then 1 else ${adminRateLimits.count} + 1 end`,
                resetAt: sql`case when ${adminRateLimits.resetAt} <= now() then ${resetAt} else ${adminRateLimits.resetAt} end`,
            },
        })
        .returning();

    if (row && row.count > 30) {
        throw new ApiError({
            statusCode: 429,
            message: "Too many attempts. Try later",
        });
    }
};

export const reserveAccount = async (email: string) => {
    return await reserveAccountByHash(createEmailLookupHash(email));
};

export const applyProgressiveDelayByHash = async (emailLookupHash: string) => {
    const failures = await getRecentFailureCountByHash(emailLookupHash);

    if (failures) {
        await new Promise((resolve) =>
            setTimeout(
                resolve,
                Math.min(250 * 2 ** Math.min(failures, 5), 8000),
            ),
        );
    }
};

export const applyProgressiveDelay = async (email: string) => {
    return await applyProgressiveDelayByHash(createEmailLookupHash(email));
};

export const recordByHash = async (
    emailLookupHash: string,
    ip: string | undefined,
    success: boolean,
) => {
    return await db
        .insert(loginAttempts)
        .values({ emailLookupHash, ip, success });
};

export const record = async (
    email: string,
    ip: string | undefined,
    success: boolean,
) => {
    return await recordByHash(createEmailLookupHash(email), ip, success);
};
