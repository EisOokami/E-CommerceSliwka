import { text } from "node:stream/consumers";
import { ZodError } from "zod";
import { validateEmailEncryptionConfig } from "../config/emailEncryption.js";
import { pool } from "../db/index.js";
import { bootstrapAdmin } from "../services/adminBootstrap.service.js";

const [email, fullName] = process.argv.slice(2);

if (!email || !fullName || process.stdin.isTTY) {
    console.error(
        'Usage: printf \'%s\' "$PASSWORD" | npm run --silent admin:create -- <email> "<full name>"',
    );
    process.exit(2);
}

try {
    validateEmailEncryptionConfig();
    const password = (await text(process.stdin)).replace(/\r?\n$/, "");
    const admin = await bootstrapAdmin({ email, fullName, password });

    console.log(`Super admin created (id: ${admin.id})`);
} catch (error) {
    console.error(
        error instanceof ZodError
            ? error.issues.map((issue) => issue.message).join("; ")
            : error instanceof Error
              ? error.message
              : "Failed to create the super admin",
    );
    process.exitCode = 1;
} finally {
    await pool.end();
}
