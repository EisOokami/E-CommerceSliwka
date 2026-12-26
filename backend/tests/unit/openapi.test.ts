import fs from "node:fs";
import path from "node:path";
import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import { parse } from "yaml";
import { app } from "../../src/app.js";

const HOST = "localhost:3001";
const BACKEND_SPEC = path.resolve(process.cwd(), "docs/openapi.yaml");
const ROOT_SPEC = path.resolve(process.cwd(), "../docs/openapi.yaml");

const HTTP_METHODS = [
    "get",
    "post",
    "put",
    "patch",
    "delete",
    "options",
    "head",
] as const;

type SpecObject = Record<string, unknown>;

function resolvePointer(root: SpecObject, pointer: string): unknown {
    const segments = pointer
        .slice(2)
        .split("/")
        .map((segment) => segment.replace(/~1/g, "/").replace(/~0/g, "~"));
    let current: unknown = root;

    for (const segment of segments) {
        if (
            typeof current !== "object" ||
            current === null ||
            !(segment in current)
        ) {
            return undefined;
        }

        current = (current as Record<string, unknown>)[segment];
    }

    return current;
}

function collectRefs(node: unknown, refs: string[] = []): string[] {
    if (Array.isArray(node)) {
        for (const item of node) {
            collectRefs(item, refs);
        }

        return refs;
    }

    if (typeof node === "object" && node !== null) {
        for (const [key, value] of Object.entries(node)) {
            if (key === "$ref" && typeof value === "string") {
                refs.push(value);
            }

            if (key !== "$ref" || typeof value !== "string") {
                collectRefs(value, refs);
            }
        }
    }

    return refs;
}

function countOperations(
    paths: Record<string, Record<string, unknown>>,
): number {
    let total = 0;

    for (const item of Object.values(paths)) {
        for (const method of HTTP_METHODS) {
            if (item[method]) {
                total += 1;
            }
        }
    }

    return total;
}

function restoreEnvVar(key: string, value: string | undefined): void {
    if (value === undefined) {
        delete process.env[key];
    }

    if (value !== undefined) {
        process.env[key] = value;
    }
}

describe("E-CommerceSliwka OpenAPI 3.1 & Swagger UI", () => {
    const originalEnv = {
        NODE_ENV: process.env.NODE_ENV,
        ENABLE_SWAGGER: process.env.ENABLE_SWAGGER,
        SWAGGER_INCLUDE_ADMIN: process.env.SWAGGER_INCLUDE_ADMIN,
        SWAGGER_SERVER_URL: process.env.SWAGGER_SERVER_URL,
    };

    afterEach(() => {
        restoreEnvVar("NODE_ENV", originalEnv.NODE_ENV);
        restoreEnvVar("ENABLE_SWAGGER", originalEnv.ENABLE_SWAGGER);
        restoreEnvVar(
            "SWAGGER_INCLUDE_ADMIN",
            originalEnv.SWAGGER_INCLUDE_ADMIN,
        );
        restoreEnvVar("SWAGGER_SERVER_URL", originalEnv.SWAGGER_SERVER_URL);
    });

    it("keeps backend/docs/openapi.yaml and root docs/openapi.yaml identical", () => {
        expect(fs.readFileSync(ROOT_SPEC, "utf8")).toBe(
            fs.readFileSync(BACKEND_SPEC, "utf8"),
        );
    });

    it("is a valid OpenAPI 3.1.0 document covering all 106 reachable endpoints", () => {
        const raw = fs.readFileSync(BACKEND_SPEC, "utf8");
        const document = parse(raw) as SpecObject;

        expect(document.openapi).toBe("3.1.0");
        expect(raw).not.toMatch(
            /(sk_live_|sk_test_[A-Za-z0-9]{16,}|AIza[A-Za-z0-9_-]{20,}|ghp_[A-Za-z0-9]{20,})/,
        );

        for (const ref of collectRefs(document)) {
            expect(ref.startsWith("#/"), `Unexpected ref ${ref}`).toBe(true);
            expect(
                resolvePointer(document, ref),
                `Unresolved $ref: ${ref}`,
            ).toBeDefined();
        }

        const components = (document.components ?? {}) as Record<
            string,
            unknown
        >;
        const securitySchemes = Object.keys(
            (components.securitySchemes ?? {}) as Record<string, unknown>,
        );
        const declaredTags = new Set(
            ((document.tags ?? []) as Array<{ name: string }>).map(
                (tag) => tag.name,
            ),
        );
        const usedTags = new Set<string>();
        const operationIds = new Set<string>();

        const paths = (document.paths ?? {}) as Record<
            string,
            Record<string, unknown>
        >;
        let adminOperations = 0;
        let storefrontOperations = 0;

        for (const [routePath, pathItem] of Object.entries(paths)) {
            for (const method of HTTP_METHODS) {
                const operation = pathItem[method] as SpecObject | undefined;

                if (!operation) {
                    continue;
                }

                if (routePath.startsWith("/api/admin")) {
                    adminOperations += 1;
                }

                if (!routePath.startsWith("/api/admin")) {
                    storefrontOperations += 1;
                }

                const operationId = operation.operationId;

                expect(
                    typeof operationId === "string" && operationId.length > 0,
                ).toBe(true);
                expect(
                    operationIds.has(operationId as string),
                    `Duplicate operationId: ${String(operationId)}`,
                ).toBe(false);

                operationIds.add(operationId as string);

                for (const tag of (operation.tags ?? []) as string[]) {
                    expect(
                        declaredTags.has(tag),
                        `Undeclared tag: ${tag}`,
                    ).toBe(true);

                    usedTags.add(tag);
                }

                for (const requirement of (operation.security ?? []) as Array<
                    Record<string, unknown>
                >) {
                    for (const scheme of Object.keys(requirement)) {
                        expect(
                            securitySchemes.includes(scheme),
                            `Unknown security scheme: ${scheme}`,
                        ).toBe(true);
                    }
                }
            }
        }

        for (const tag of declaredTags) {
            expect(usedTags.has(tag), `Unused tag: ${tag}`).toBe(true);
        }

        expect(storefrontOperations).toBe(50);
        expect(adminOperations).toBe(56);
        expect(storefrontOperations + adminOperations).toBe(106);
    });

    it("redirects /api-docs to /api-docs/ and serves swagger-ui-init.js pointing to /api-docs.json", async () => {
        const redirectResponse = await request(app)
            .get("/api-docs")
            .set("Host", HOST);

        expect(redirectResponse.status).toBe(301);
        expect(redirectResponse.headers.location).toBe("/api-docs/");

        const initResponse = await request(app)
            .get("/api-docs/swagger-ui-init.js")
            .set("Host", HOST);

        expect(initResponse.status).toBe(200);
        expect(initResponse.headers["content-type"]).toContain(
            "application/javascript",
        );
        expect(initResponse.text).toContain('"/api-docs.json"');

        process.env.ENABLE_SWAGGER = "false";

        expect(
            (await request(app).get("/api-docs").set("Host", HOST)).status,
        ).toBe(404);
    });

    it("serves Swagger UI HTML at /api-docs/ with route-scoped CSP", async () => {
        const response = await request(app).get("/api-docs/").set("Host", HOST);

        expect(response.status).toBe(200);
        expect(response.headers["content-type"]).toContain("text/html");
        expect(response.text).toContain("swagger-ui");
        expect(response.headers["content-security-policy"]).toContain(
            "'unsafe-inline'",
        );
    });

    it("includes all 106 operations in dev/test and strips all /api/admin/* paths, Admin tags, and Admin schemes when SWAGGER_INCLUDE_ADMIN=false", async () => {
        const fullResponse = await request(app)
            .get("/api-docs.json")
            .set("Host", HOST);

        expect(fullResponse.status).toBe(200);

        const fullBody = fullResponse.body as OpenApiTestBody;

        expect(fullBody.openapi).toBe("3.1.0");
        expect(countOperations(fullBody.paths)).toBe(106);

        process.env.SWAGGER_INCLUDE_ADMIN = "false";
        process.env.SWAGGER_SERVER_URL = "https://custom-store.example.com/";

        const filteredResponse = await request(app)
            .get("/api-docs.json")
            .set("Host", HOST);

        expect(filteredResponse.status).toBe(200);

        const body = filteredResponse.body as OpenApiTestBody;

        expect(body.servers[0]?.url).toBe("https://custom-store.example.com");
        expect(
            Object.keys(body.paths).filter((routePath) =>
                routePath.startsWith("/api/admin"),
            ),
        ).toEqual([]);
        expect(countOperations(body.paths)).toBe(50);
        expect(
            body.tags.filter((tag) => tag.name.startsWith("Admin")),
        ).toEqual([]);
        expect(
            Object.keys(body.components.securitySchemes).filter((scheme) =>
                scheme.startsWith("admin"),
            ),
        ).toEqual([]);
    });

    it("disables Swagger by default in production and strips admin docs when opted in without SWAGGER_INCLUDE_ADMIN=true", async () => {
        process.env.ENABLE_SWAGGER = "false";

        expect(
            (await request(app).get("/api-docs/").set("Host", HOST)).status,
        ).toBe(404);
        expect(
            (await request(app).get("/api-docs.json").set("Host", HOST)).status,
        ).toBe(404);

        delete process.env.ENABLE_SWAGGER;
        delete process.env.SWAGGER_INCLUDE_ADMIN;
        process.env.NODE_ENV = "production";

        expect(
            (await request(app).get("/api-docs/").set("Host", HOST)).status,
        ).toBe(404);
        expect(
            (await request(app).get("/api-docs.json").set("Host", HOST)).status,
        ).toBe(404);

        process.env.ENABLE_SWAGGER = "true";

        const productionResponse = await request(app)
            .get("/api-docs.json")
            .set("Host", HOST);

        expect(productionResponse.status).toBe(200);

        const productionBody = productionResponse.body as OpenApiTestBody;

        expect(
            Object.keys(productionBody.paths).filter((routePath) =>
                routePath.startsWith("/api/admin"),
            ),
        ).toEqual([]);
        expect(countOperations(productionBody.paths)).toBe(50);
    });

    it("preserves strict default Helmet CSP on non-docs routes", async () => {
        const response = await request(app)
            .get("/api/auth/verify-email")
            .set("Host", HOST);

        expect(response.status).toBe(400);

        const csp = String(response.headers["content-security-policy"] ?? "");
        const scriptSrc = csp
            .split(";")
            .map((part) => part.trim())
            .find((part) => part.startsWith("script-src "));

        expect(scriptSrc).toBe("script-src 'self'");
        expect(scriptSrc).not.toContain("'unsafe-inline'");
    });
});

interface OpenApiTestBody {
    openapi: string;
    servers: Array<{ url: string }>;
    tags: Array<{ name: string }>;
    paths: Record<string, Record<string, unknown>>;
    components: {
        securitySchemes: Record<string, unknown>;
    };
}
