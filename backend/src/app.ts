import { startCheckoutReconciliation } from "./jobs/checkoutReconciliation.js";
import { startFileCleanup } from "./jobs/fileCleanup.js";
import { createAdminRouter } from "./routes/admin.route.js";
import { validateAdminConfig } from "./config/admin.js";
import { validateEmailEncryptionConfig } from "./config/emailEncryption.js";
import { startAdminSessionCleanup } from "./jobs/adminSessionCleanup.js";
import { startRetentionCleanup } from "./jobs/retentionCleanup.js";
import { validateStripeConfig } from "./config/stripe.js";
import { legalVersions } from "./config/legal.js";
import { pool } from "./db/index.js";
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import rateLimit from "express-rate-limit";
import hpp from "hpp";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import hostValidation from "host-validation";
import { issueCsrfCookie } from "./middlewares/csrf.middleware.js";
import { errorMiddleware } from "./middlewares/error.middleware.js";
import authRoutes from "./routes/auth.route.js";
import cartsRoutes from "./routes/carts.route.js";
import uploadsRoutes from "./routes/uploads.route.js";
import ordersRoutes from "./routes/orders.route.js";
import productsRoutes from "./routes/products.route.js";
import reviewsRoutes from "./routes/reviews.route.js";
import usersRoutes from "./routes/users.route.js";
import wishlistsRoutes from "./routes/wishlists.route.js";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { pinoHttp } from "pino-http";
import { logger, httpLoggingOptions } from "./utils/logger.js";
import { bffClientIp } from "./middlewares/clientIp.middleware.js";
import {
    rateLimitAudit,
    securityAudit,
} from "./middlewares/securityAudit.middleware.js";
import { registerSwaggerDocs } from "./docs/swagger.js";

dotenv.config({ quiet: true });

validateAdminConfig();
validateEmailEncryptionConfig();
validateStripeConfig();
legalVersions();

const app = express();

app.set("query parser", "extended");

if (process.env.TRUST_PROXY) {
    app.set(
        "trust proxy",
        process.env.TRUST_PROXY.split(",")
            .map((value) => value.trim())
            .filter(Boolean),
    );
}

if (process.env.TRUST_PROXY_HOPS) {
    app.set("trust proxy", Number(process.env.TRUST_PROXY_HOPS));
}

const port = process.env.PORT || 3001;

const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    message: {
        status: 429,
        error: "Too many requests",
        message: "Too many requests. Please try again in 15 minutes.",
    },
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => req.path.startsWith("/files/"),
});

const hosts = process.env.HOSTS?.split(",");
const corsUrls = process.env.CORS_URLS?.split(",");

app.disable("x-powered-by");
app.use(pinoHttp(httpLoggingOptions));
app.use(bffClientIp);
app.use(rateLimitAudit);
app.use(hostValidation({ hosts: hosts }));
app.use("/api/admin", createAdminRouter());
app.use(
    cors({
        origin: corsUrls,
        credentials: true,
    }),
);
app.use(express.json({ limit: "10kb" }));
app.use(express.urlencoded({ extended: true, limit: "10kb" }));
app.use(securityAudit());
app.use(hpp());
app.use(helmet());
app.use(helmet.hidePoweredBy());
app.use(limiter);
app.use(cookieParser());
app.use(issueCsrfCookie);

app.use("/api/auth", authRoutes);
app.use("/api/carts", cartsRoutes);
app.use("/api/uploads", uploadsRoutes);
app.use("/api/orders", ordersRoutes);
app.use("/api/products", productsRoutes);
app.use("/api/reviews", reviewsRoutes);
app.use("/api/users", usersRoutes);
app.use("/api/wishlists", wishlistsRoutes);

app.use(
    "/files",
    helmet.crossOriginResourcePolicy({
        policy: "cross-origin",
    }),
    express.static(
        path.resolve(
            process.env.UPLOAD_DIR ?? path.join(process.cwd(), "uploads"),
        ),
        {
            dotfiles: "deny",
            index: false,
            fallthrough: false,
            setHeaders: (res) => {
                res.setHeader("X-Content-Type-Options", "nosniff");
            },
        },
    ),
);

registerSwaggerDocs(app);

app.use(errorMiddleware);

export { app };

const isDirectEntry =
    process.env.VITEST !== "true" &&
    process.argv[1] !== undefined &&
    import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectEntry) {
    const server = app.listen(port, () => {
        logger.info({ event: "app.started", port }, "Server listening");
    });

    const stopCleanup = startAdminSessionCleanup();
    const stopFileCleanup = startFileCleanup();
    const stopCheckouts = startCheckoutReconciliation();
    const stopRetention = startRetentionCleanup();

    let stopping = false;

    const shutdown = () => {
        if (stopping) {
            return;
        }

        stopping = true;

        server.close(async () => {
            try {
                await Promise.all([
                    stopCleanup(),
                    stopFileCleanup(),
                    stopCheckouts(),
                    stopRetention(),
                ]);
            } finally {
                await pool.end();
            }
        });

        setTimeout(() => server.closeAllConnections(), 10000).unref();
    };

    process.once("SIGTERM", shutdown);
    process.once("SIGINT", shutdown);
}
