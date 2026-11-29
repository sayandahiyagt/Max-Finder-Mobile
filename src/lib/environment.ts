import { X509Certificate } from "node:crypto";

const loopback = new Set(["127.0.0.1", "localhost"]);
const projectRefPattern = /^[a-z0-9]{20}$/;

function required(env: NodeJS.ProcessEnv, name: string) {
  const value = env[name]?.trim();
  if (!value) throw new Error(`Missing ${name}.`);
  return value;
}

function readUrl(env: NodeJS.ProcessEnv, name: string) {
  const value = required(env, name);
  const url = URL.parse(value);
  if (!url || /[?#]/.test(value)) {
    throw new Error(`${name} must be a URL without query parameters or a fragment.`);
  }
  return url;
}

function databaseCertificate(env: NodeJS.ProcessEnv) {
  const encoded = required(env, "SUPABASE_DB_CA_CERT_BASE64");
  const decoded = Buffer.from(encoded, "base64");
  if (decoded.toString("base64") === encoded) {
    try {
      const certificate = new X509Certificate(decoded);
      if (certificate.ca) return certificate.toString();
    } catch {
      // Report an invalid certificate without echoing environment values.
    }
  }
  throw new Error("SUPABASE_DB_CA_CERT_BASE64 must contain a base64 CA certificate.");
}

export function readStorageKey(env: NodeJS.ProcessEnv = process.env) {
  const legacy = env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (legacy) {
    try {
      const parts = legacy.split(".");
      const claims: unknown = JSON.parse(Buffer.from(parts[1] ?? "", "base64url").toString());
      // This catches misconfiguration; Storage still verifies the JWT signature.
      if (
        parts.length === 3 && parts.every(part => /^[A-Za-z0-9_-]+$/.test(part)) &&
        ["preview", "production"].includes(env.VERCEL_ENV ?? "") &&
        claims && typeof claims === "object" &&
        "role" in claims && claims.role === "service_role" &&
        "ref" in claims && typeof claims.ref === "string" &&
        URL.parse(env.NEXT_PUBLIC_SUPABASE_URL ?? "")?.origin === `https://${claims.ref}.supabase.co`
      ) return legacy;
    } catch {
      // Never echo credentials in configuration errors.
    }
    throw new Error("Hosted Storage requires this project's service-role key.");
  }
  const key = env.SUPABASE_SECRET_KEY?.trim();
  if (!key?.startsWith("sb_secret_")) throw new Error("Photo storage is not configured.");
  return key;
}

export function readEnvironment(env: NodeJS.ProcessEnv = process.env) {
  const stage = env.VERCEL_ENV || (env.VERCEL ? "" : "local");
  if (stage !== "local" && stage !== "preview" && stage !== "production") {
    throw new Error("Use localhost, Vercel Preview, or Vercel Production.");
  }
  if (stage === "local" && env.VERCEL) {
    throw new Error("Vercel deployments must select Preview or Production.");
  }
  const api = readUrl(env, "NEXT_PUBLIC_SUPABASE_URL");
  if (api.username || api.password || api.pathname !== "/") {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL must be the Supabase origin.");
  }
  const publishableKey = required(env, "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(publishableKey)) {
    throw new Error("Use a Supabase publishable key for NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.");
  }
  const databaseKey = stage === "preview" ? "PREVIEW_DATABASE_URL" : "DATABASE_URL";
  const database = readUrl(env, databaseKey);
  if (
    !["postgres:", "postgresql:"].includes(database.protocol) ||
    !database.username || !database.password || database.pathname !== "/postgres"
  ) {
    throw new Error(`${databaseKey} must point to PostgreSQL with credentials.`);
  }

  const supabase = { url: api.origin, publishableKey };
  const pool = { connectionString: database.href, max: 1 };
  if (stage === "local") {
    if (
      api.protocol !== "http:" || !loopback.has(api.hostname) || api.port !== "55321" ||
      !loopback.has(database.hostname) || database.port !== "55322"
    ) {
      throw new Error("Version A local development requires Supabase on loopback ports 55321 and 55322.");
    }
    return { stage, supabase, pool };
  }

  const preview = required(env, "SUPABASE_PREVIEW_PROJECT_REF");
  const production = required(env, "SUPABASE_PRODUCTION_PROJECT_REF");
  if (preview === production || ![preview, production].every(ref => projectRefPattern.test(ref))) {
    throw new Error("Preview and Production must use distinct Supabase project refs.");
  }
  const ref = stage === "preview" ? preview : production;
  if (api.origin !== `https://${ref}.supabase.co`) {
    throw new Error("Supabase URL does not match the configured deployment project.");
  }
  if (
    !database.hostname.endsWith(".pooler.supabase.com") ||
    database.port !== "6543" ||
    !decodeURIComponent(database.username).endsWith(`.${ref}`)
  ) {
    throw new Error(`${databaseKey} must use this deployment project's transaction pooler.`);
  }

  return {
    stage,
    supabase,
    pool: {
      ...pool,
      ssl: { ca: databaseCertificate(env), rejectUnauthorized: true },
    },
  };
}
