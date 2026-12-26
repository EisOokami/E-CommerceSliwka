import { readFile } from "node:fs/promises";
import dotenv from "dotenv";
import type { Pool, PoolClient } from "pg";
import { validateEmailEncryptionConfig } from "../config/emailEncryption.js";
import { pool } from "../db/index.js";
import {
    createEmailLookupHash,
    decryptEmail,
    decryptOptionalEmail,
    encryptEmail,
    normalizeEmail,
} from "../services/emailCrypto.service.js";

dotenv.config({ quiet: true });

interface MigrationOptions {
    dryRun: boolean;
    finalize: boolean;
    batchSize: number;
}

interface DuplicateGroup {
    count: number;
    ids: string[];
}

export interface MigrationSummary {
    alreadyFinalized: boolean;
    usersMigrated: number;
    usersPendingMigrated: number;
    adminsMigrated: number;
    loginAttemptsMigrated: number;
    usersVerified: number;
    adminsVerified: number;
    loginAttemptsVerified: number;
    finalized: boolean;
}

function parseOptions(argv: string[]): MigrationOptions {
    const dryRun = argv.includes("--dry-run");
    const finalize = argv.includes("--finalize");
    const batchArg = argv.find((arg) => arg.startsWith("--batch-size="));
    const batchSize = batchArg ? Number(batchArg.split("=")[1]) : 100;

    if (!Number.isInteger(batchSize) || batchSize < 1 || batchSize > 5000) {
        throw new Error("--batch-size must be an integer between 1 and 5000");
    }

    if (dryRun && finalize) {
        throw new Error("Cannot combine --dry-run and --finalize");
    }

    return { dryRun, finalize, batchSize };
}

async function hasColumn(
    client: PoolClient,
    table: string,
    column: string,
): Promise<boolean> {
    const { rows } = await client.query<{ exists: boolean }>(
        `
            SELECT EXISTS (
                SELECT 1 FROM information_schema.columns
                WHERE table_schema = 'public' 
                    AND table_name = $1 
                    AND column_name = $2
            ) AS exists
        `,
        [table, column],
    );

    return rows[0]?.exists === true;
}

async function detectDuplicates(
    client: PoolClient,
    table: "users" | "admins",
): Promise<DuplicateGroup[]> {
    const { rows } = await client.query<{ id: string; email: string }>(
        `SELECT id, email FROM "${table}" ORDER BY id ASC`,
    );

    const byHash = new Map<string, string[]>();

    for (const row of rows) {
        const hash = createEmailLookupHash(normalizeEmail(row.email));
        const ids = byHash.get(hash) ?? [];

        ids.push(row.id);
        byHash.set(hash, ids);
    }

    const duplicates: DuplicateGroup[] = [];

    for (const ids of byHash.values()) {
        if (ids.length > 1) {
            duplicates.push({ count: ids.length, ids });
        }
    }

    return duplicates;
}

export async function runEmailMigration(
    dbPool: Pool,
    options: MigrationOptions,
): Promise<MigrationSummary> {
    validateEmailEncryptionConfig();

    const summary: MigrationSummary = {
        alreadyFinalized: false,
        usersMigrated: 0,
        usersPendingMigrated: 0,
        adminsMigrated: 0,
        loginAttemptsMigrated: 0,
        usersVerified: 0,
        adminsVerified: 0,
        loginAttemptsVerified: 0,
        finalized: false,
    };

    const client = await dbPool.connect();

    try {
        const [hasUserEmail, hasUserPending, hasAdminEmail, hasAttemptEmail] =
            await Promise.all([
                hasColumn(client, "users", "email"),
                hasColumn(client, "users", "pending_email"),
                hasColumn(client, "admins", "email"),
                hasColumn(client, "login_attempts", "email"),
            ]);

        if (
            !hasUserEmail &&
            !hasUserPending &&
            !hasAdminEmail &&
            !hasAttemptEmail
        ) {
            summary.alreadyFinalized = true;

            return summary;
        }

        const hasEncryptedColumns = await Promise.all([
            hasColumn(client, "users", "email_ciphertext"),
            hasColumn(client, "users", "email_lookup_hash"),
            hasColumn(client, "admins", "email_ciphertext"),
            hasColumn(client, "login_attempts", "email_lookup_hash"),
        ]);

        if (hasEncryptedColumns.some((exists) => !exists)) {
            throw new Error(
                "Encrypted email columns are missing. Run `npm run db:migrate` first.",
            );
        }

        if (hasUserEmail) {
            const duplicateUsers = await detectDuplicates(client, "users");

            if (duplicateUsers.length > 0) {
                throw new Error(
                    `Aborting migration: found ${duplicateUsers.length} normalized duplicate email group(s) in users (ids: ${duplicateUsers.map((group) => group.ids.join("/")).join(", ")})`,
                );
            }
        }

        if (hasAdminEmail) {
            const duplicateAdmins = await detectDuplicates(client, "admins");

            if (duplicateAdmins.length > 0) {
                throw new Error(
                    `Aborting migration: found ${duplicateAdmins.length} normalized duplicate email group(s) in admins (ids: ${duplicateAdmins.map((group) => group.ids.join("/")).join(", ")})`,
                );
            }
        }

        if (options.dryRun) {
            const [
                usersCount,
                usersPendingCount,
                adminsCount,
                loginAttemptsCount,
            ] = await Promise.all([
                hasUserEmail
                    ? client.query<{ count: string }>(
                          `SELECT count(*)::text AS count FROM users WHERE email_ciphertext IS NULL`,
                      )
                    : { rows: [{ count: "0" }] },
                hasUserPending
                    ? client.query<{ count: string }>(
                          `SELECT count(*)::text AS count FROM users WHERE pending_email IS NOT NULL AND pending_email_ciphertext IS NULL`,
                      )
                    : { rows: [{ count: "0" }] },
                hasAdminEmail
                    ? client.query<{ count: string }>(
                          `SELECT count(*)::text AS count FROM admins WHERE email_ciphertext IS NULL`,
                      )
                    : { rows: [{ count: "0" }] },
                hasAttemptEmail
                    ? client.query<{ count: string }>(
                          `SELECT count(*)::text AS count FROM login_attempts WHERE email_lookup_hash IS NULL`,
                      )
                    : { rows: [{ count: "0" }] },
            ]);

            summary.usersMigrated = Number(usersCount.rows[0]?.count ?? 0);
            summary.usersPendingMigrated = Number(
                usersPendingCount.rows[0]?.count ?? 0,
            );
            summary.adminsMigrated = Number(adminsCount.rows[0]?.count ?? 0);
            summary.loginAttemptsMigrated = Number(
                loginAttemptsCount.rows[0]?.count ?? 0,
            );

            return summary;
        }

        if (hasUserEmail) {
            while (true) {
                const { rows } = await client.query<{
                    id: string;
                    email: string;
                }>(
                    `
                        SELECT id, email 
                        FROM users 
                        WHERE email_ciphertext IS NULL 
                        ORDER BY id ASC 
                        LIMIT $1
                    `,
                    [options.batchSize],
                );

                if (rows.length === 0) {
                    break;
                }

                await client.query("BEGIN");

                try {
                    for (const row of rows) {
                        const encrypted = encryptEmail(row.email, {
                            table: "users",
                            column: "email",
                        });

                        await client.query(
                            `
                                UPDATE users
                                SET email_ciphertext = $1,
                                    email_nonce = $2,
                                    email_auth_tag = $3,
                                    email_key_version = $4,
                                    email_lookup_hash = $5
                                WHERE id = $6
                            `,
                            [
                                encrypted.ciphertext,
                                encrypted.nonce,
                                encrypted.authTag,
                                encrypted.keyVersion,
                                encrypted.lookupHash,
                                row.id,
                            ],
                        );

                        summary.usersMigrated++;
                    }

                    await client.query("COMMIT");
                } catch (error) {
                    await client.query("ROLLBACK");

                    throw error;
                }
            }
        }

        if (hasUserPending) {
            while (true) {
                const { rows } = await client.query<{
                    id: string;
                    pending_email: string;
                }>(
                    `
                        SELECT id, pending_email 
                        FROM users
                        WHERE pending_email IS NOT NULL 
                            AND pending_email_ciphertext IS NULL
                        ORDER BY id ASC 
                        LIMIT $1
                    `,
                    [options.batchSize],
                );

                if (rows.length === 0) {
                    break;
                }

                await client.query("BEGIN");

                try {
                    for (const row of rows) {
                        const encrypted = encryptEmail(row.pending_email, {
                            table: "users",
                            column: "pending_email",
                        });

                        await client.query(
                            `
                                UPDATE users
                                SET pending_email_ciphertext = $1,
                                    pending_email_nonce = $2,
                                    pending_email_auth_tag = $3,
                                    pending_email_key_version = $4,
                                    pending_email_lookup_hash = $5
                                WHERE id = $6
                            `,
                            [
                                encrypted.ciphertext,
                                encrypted.nonce,
                                encrypted.authTag,
                                encrypted.keyVersion,
                                encrypted.lookupHash,
                                row.id,
                            ],
                        );

                        summary.usersPendingMigrated++;
                    }

                    await client.query("COMMIT");
                } catch (error) {
                    await client.query("ROLLBACK");

                    throw error;
                }
            }
        }

        if (hasAdminEmail) {
            while (true) {
                const { rows } = await client.query<{
                    id: string;
                    email: string;
                }>(
                    `
                        SELECT id, email 
                        FROM admins 
                        WHERE email_ciphertext IS NULL 
                        ORDER BY id ASC 
                        LIMIT $1
                    `,
                    [options.batchSize],
                );

                if (rows.length === 0) {
                    break;
                }

                await client.query("BEGIN");

                try {
                    for (const row of rows) {
                        const encrypted = encryptEmail(row.email, {
                            table: "admins",
                            column: "email",
                        });

                        await client.query(
                            `
                                UPDATE admins
                                SET email_ciphertext = $1,
                                    email_nonce = $2,
                                    email_auth_tag = $3,
                                    email_key_version = $4,
                                    email_lookup_hash = $5
                                WHERE id = $6
                            `,
                            [
                                encrypted.ciphertext,
                                encrypted.nonce,
                                encrypted.authTag,
                                encrypted.keyVersion,
                                encrypted.lookupHash,
                                row.id,
                            ],
                        );

                        summary.adminsMigrated++;
                    }

                    await client.query("COMMIT");
                } catch (error) {
                    await client.query("ROLLBACK");

                    throw error;
                }
            }
        }

        if (hasAttemptEmail) {
            while (true) {
                const { rows } = await client.query<{
                    id: string;
                    email: string;
                }>(
                    `
                        SELECT id, email 
                        FROM login_attempts 
                        WHERE email_lookup_hash IS NULL 
                        ORDER BY id ASC 
                        LIMIT $1
                    `,
                    [options.batchSize],
                );

                if (rows.length === 0) {
                    break;
                }

                await client.query("BEGIN");

                try {
                    for (const row of rows) {
                        const hash = createEmailLookupHash(row.email);

                        await client.query(
                            `UPDATE login_attempts SET email_lookup_hash = $1 WHERE id = $2`,
                            [hash, row.id],
                        );

                        summary.loginAttemptsMigrated++;
                    }

                    await client.query("COMMIT");
                } catch (error) {
                    await client.query("ROLLBACK");

                    throw error;
                }
            }
        }

        if (hasUserEmail) {
            const { rows } = await client.query<{
                id: string;
                email: string;
                email_ciphertext: string;
                email_nonce: string;
                email_auth_tag: string;
                email_key_version: number;
                email_lookup_hash: string;
                pending_email: string | null;
                pending_email_ciphertext: string | null;
                pending_email_nonce: string | null;
                pending_email_auth_tag: string | null;
                pending_email_key_version: number | null;
                pending_email_lookup_hash: string | null;
            }>(
                `
                    SELECT 
                        id, 
                        email, 
                        email_ciphertext, 
                        email_nonce, 
                        email_auth_tag, 
                        email_key_version, 
                        email_lookup_hash,
                        ${hasUserPending ? "pending_email" : "NULL AS pending_email"},
                        pending_email_ciphertext, 
                        pending_email_nonce, 
                        pending_email_auth_tag, 
                        pending_email_key_version, 
                        pending_email_lookup_hash
                    FROM users
                `,
            );

            for (const row of rows) {
                const expected = normalizeEmail(row.email);
                const decrypted = decryptEmail(
                    {
                        ciphertext: row.email_ciphertext,
                        nonce: row.email_nonce,
                        authTag: row.email_auth_tag,
                        keyVersion: row.email_key_version,
                    },
                    { table: "users", column: "email" },
                );

                if (
                    decrypted !== expected ||
                    row.email_lookup_hash !== createEmailLookupHash(expected)
                ) {
                    throw new Error(
                        `Verification failed for users row id=${row.id}`,
                    );
                }

                if (row.pending_email !== null) {
                    const expectedPending = normalizeEmail(row.pending_email);
                    const decryptedPending = decryptOptionalEmail(
                        {
                            ciphertext: row.pending_email_ciphertext,
                            nonce: row.pending_email_nonce,
                            authTag: row.pending_email_auth_tag,
                            keyVersion: row.pending_email_key_version,
                        },
                        { table: "users", column: "pending_email" },
                    );

                    if (
                        decryptedPending !== expectedPending ||
                        row.pending_email_lookup_hash !==
                            createEmailLookupHash(expectedPending)
                    ) {
                        throw new Error(
                            `Pending email verification failed for users row id=${row.id}`,
                        );
                    }
                }

                summary.usersVerified++;
            }
        }

        if (hasAdminEmail) {
            const { rows } = await client.query<{
                id: string;
                email: string;
                email_ciphertext: string;
                email_nonce: string;
                email_auth_tag: string;
                email_key_version: number;
                email_lookup_hash: string;
            }>(
                `
                    SELECT 
                        id, 
                        email, 
                        email_ciphertext, 
                        email_nonce, 
                        email_auth_tag, 
                        email_key_version, 
                        email_lookup_hash 
                    FROM admins
                `,
            );

            for (const row of rows) {
                const expected = normalizeEmail(row.email);
                const decrypted = decryptEmail(
                    {
                        ciphertext: row.email_ciphertext,
                        nonce: row.email_nonce,
                        authTag: row.email_auth_tag,
                        keyVersion: row.email_key_version,
                    },
                    { table: "admins", column: "email" },
                );

                if (
                    decrypted !== expected ||
                    row.email_lookup_hash !== createEmailLookupHash(expected)
                ) {
                    throw new Error(
                        `Verification failed for admins row id=${row.id}`,
                    );
                }

                summary.adminsVerified++;
            }
        }

        if (hasAttemptEmail) {
            const { rows } = await client.query<{
                id: string;
                email: string;
                email_lookup_hash: string;
            }>(`SELECT id, email, email_lookup_hash FROM login_attempts`);

            for (const row of rows) {
                if (
                    row.email_lookup_hash !== createEmailLookupHash(row.email)
                ) {
                    throw new Error(
                        `Verification failed for login_attempts row id=${row.id}`,
                    );
                }

                summary.loginAttemptsVerified++;
            }
        }

        if (options.finalize) {
            const sql = await readFile(
                new URL(
                    "../../scripts/email-migration/finalize_email_encryption.sql",
                    import.meta.url,
                ),
                "utf8",
            );

            await client.query("BEGIN");

            try {
                await client.query(sql);
                await client.query("COMMIT");

                summary.finalized = true;
            } catch (error) {
                await client.query("ROLLBACK");

                throw error;
            }
        }

        return summary;
    } finally {
        client.release();
    }
}

if (
    process.argv[1] !== undefined &&
    import.meta.url.endsWith(process.argv[1].replace(/\\/g, "/"))
) {
    try {
        const options = parseOptions(process.argv.slice(2));
        const summary = await runEmailMigration(pool, options);

        console.log(JSON.stringify({ status: "ok", ...summary }));
    } catch (error) {
        console.error(
            error instanceof Error ? error.message : "Email migration failed",
        );

        process.exitCode = 1;
    } finally {
        await pool.end();
    }
}
