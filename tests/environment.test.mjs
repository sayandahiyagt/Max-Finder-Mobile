import assert from "node:assert/strict";
import test from "node:test";
import { rootCertificates } from "node:tls";
import { readEnvironment } from "../src/lib/environment.ts";

const local = {
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:55321",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
  DATABASE_URL: "postgresql://postgres:local-test@127.0.0.1:55322/postgres",
};
const refs = {
  preview: "abcdefghijklmnopqrst",
  production: "bcdefghijklmnopqrstu",
};
const ca = rootCertificates[0];

function hosted(stage) {
  const ref = refs[stage];
  const databaseKey = stage === "preview" ? "PREVIEW_DATABASE_URL" : "DATABASE_URL";
  return {
    VERCEL: "1",
    VERCEL_ENV: stage,
    SUPABASE_PREVIEW_PROJECT_REF: refs.preview,
    SUPABASE_PRODUCTION_PROJECT_REF: refs.production,
    SUPABASE_DB_CA_CERT_BASE64: Buffer.from(ca).toString("base64"),
    NEXT_PUBLIC_SUPABASE_URL: `https://${ref}.supabase.co`,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: local.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    [databaseKey]: `postgresql://postgres.${ref}:test@unit.pooler.supabase.com:6543/postgres`,
  };
}

test("accepts the isolated loopback stack without hosted settings", () => {
  const config = readEnvironment(local);
  assert.equal(config.stage, "local");
  assert.equal(config.pool.connectionString, local.DATABASE_URL);
  assert.equal(config.supabase.url, local.NEXT_PUBLIC_SUPABASE_URL);
});

for (const stage of ["preview", "production"]) {
  test(`accepts the matching Vercel ${stage} project with verified TLS`, () => {
    const config = readEnvironment(hosted(stage));
    assert.equal(config.stage, stage);
    assert.equal(config.pool.ssl.rejectUnauthorized, true);
    assert.match(config.pool.ssl.ca, /^-----BEGIN CERTIFICATE-----/);
  });
}

const preview = hosted("preview");
const production = hosted("production");

test("Preview uses its own database URL even if DATABASE_URL points to Production", () => {
  const config = readEnvironment({ ...preview, DATABASE_URL: production.DATABASE_URL });
  assert.equal(config.pool.connectionString, preview.PREVIEW_DATABASE_URL);
});

test("Preview will not fall back to DATABASE_URL even when it points to Preview", () => {
  assert.throws(() => readEnvironment({
    ...preview,
    PREVIEW_DATABASE_URL: "",
    DATABASE_URL: preview.PREVIEW_DATABASE_URL,
  }), /Missing PREVIEW_DATABASE_URL/);
});

test("Production and local development ignore PREVIEW_DATABASE_URL", () => {
  for (const env of [production, local]) {
    const config = readEnvironment({ ...env, PREVIEW_DATABASE_URL: preview.PREVIEW_DATABASE_URL });
    assert.equal(config.pool.connectionString, env.DATABASE_URL);
  }
});

test("accepts a percent-encoded pooler username for the same project", () => {
  const url = new URL(production.DATABASE_URL);
  url.username = `postgres%2E${refs.production}`;
  const config = readEnvironment({ ...production, DATABASE_URL: url.href });
  assert.equal(config.pool.connectionString, url.href);
  assert.equal(config.pool.ssl.rejectUnauthorized, true);
});

test("rejects a percent-encoded pooler username from a different project", () => {
  const url = new URL(production.DATABASE_URL);
  url.username = `postgres%2E${refs.preview}`;
  assert.throws(() => readEnvironment({ ...production, DATABASE_URL: url.href }), /transaction pooler/);
});

const rejected = [
  ["local API from the reference stack", local, { NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321" }, /loopback/],
  ["local database from the reference stack", local, { DATABASE_URL: local.DATABASE_URL.replace(":55322", ":54322") }, /loopback/],
  ["local API pointing to hosted development", local, { NEXT_PUBLIC_SUPABASE_URL: preview.NEXT_PUBLIC_SUPABASE_URL }, /loopback/],
  ["local database pointing to hosted development", local, { DATABASE_URL: preview.PREVIEW_DATABASE_URL }, /loopback/],
  ["Vercel with no stage", local, { VERCEL: "1" }, /Preview/],
  ["Vercel Development", local, { VERCEL: "1", VERCEL_ENV: "development" }, /Preview/],
  ["Preview API pointing to Production", preview, { NEXT_PUBLIC_SUPABASE_URL: production.NEXT_PUBLIC_SUPABASE_URL }, /deployment project/],
  ["Production database pointing to Preview", production, { DATABASE_URL: preview.PREVIEW_DATABASE_URL }, /transaction pooler/],
  ["Preview database pointing to Production", preview, { PREVIEW_DATABASE_URL: production.DATABASE_URL }, /PREVIEW_DATABASE_URL must use this deployment project's transaction pooler/],
  ["Preview configured with a local API", preview, { NEXT_PUBLIC_SUPABASE_URL: local.NEXT_PUBLIC_SUPABASE_URL }, /deployment project/],
  ["Preview configured with a local database", preview, { PREVIEW_DATABASE_URL: local.DATABASE_URL }, /transaction pooler/],
  ["identical hosted refs", preview, { SUPABASE_PRODUCTION_PROJECT_REF: refs.preview }, /distinct/],
  ["missing hosted CA", preview, { SUPABASE_DB_CA_CERT_BASE64: "" }, /Missing SUPABASE_DB_CA_CERT_BASE64/],
  ["invalid hosted CA", preview, { SUPABASE_DB_CA_CERT_BASE64: "YmFk" }, /base64 CA certificate/],
  ["database URL overriding TLS options", preview, { PREVIEW_DATABASE_URL: `${preview.PREVIEW_DATABASE_URL}?sslmode=disable` }, /query parameters/],
  ["private key in the publishable variable", local, { NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_secret_test" }, /publishable key/],
];

for (const [name, env, patch, message] of rejected) {
  test(`rejects ${name}`, () => {
    assert.throws(() => readEnvironment({ ...env, ...patch }), message);
  });
}
