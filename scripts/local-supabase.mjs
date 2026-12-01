import { spawnSync } from "node:child_process";
import { appendFileSync, lstatSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";
import { readEnvironment } from "../src/lib/environment.ts";
import { assertPrivateWindowsEnv, writePrivateWindowsEnv } from "./windows-local-env.mjs";

const [command] = process.argv.slice(2);
const windows = process.platform === "win32";
const context = windows ? "desktop-linux" : "colima-maxfinder-local";
const network = "max-finder-version-a-loopback";
const bindOption = "com.docker.network.bridge.host_binding_ipv4";
const cwd = fileURLToPath(new URL("../", import.meta.url));
const supabaseCli = fileURLToPath(new URL("../node_modules/supabase/dist/supabase.js", import.meta.url));
if (process.argv.length !== 3 || !["start", "stop"].includes(command)) {
  throw new Error("Use npm run db:start or npm run db:stop.");
}
if (process.env.VERCEL || process.env.VERCEL_ENV || process.env.DOCKER_HOST) {
  throw new Error("Local Supabase requires a local shell without DOCKER_HOST.");
}

const env = { ...process.env, DOCKER_CONTEXT: context };
function docker(...args) {
  return spawnSync("docker", args, { env, encoding: "utf8" });
}

if (docker("info").status !== 0) {
  const engine = windows ? "Docker Desktop with Linux containers" : "Colima";
  throw new Error(`Start ${engine} with the Docker context ${context} first.`);
}

function supabase(...args) {
  const result = spawnSync(process.execPath, [supabaseCli, ...args, "--network-id", network], {
    cwd,
    env,
    encoding: "utf8",
  });
  // Supabase start/status prints connection strings and secrets. Keep output local.
  if (result.status !== 0) {
    throw new Error(`Local Supabase ${args[0]} failed in ${context}.`);
  }
  return result.stdout;
}

if (command === "start") {
  const existing = docker(
    "network", "inspect", "--format", `{{ index .Options "${bindOption}" }}`, network,
  );
  if (existing.status === 0) {
    if (existing.stdout.trim() !== "127.0.0.1") {
      throw new Error(`Docker network ${network} does not bind published ports to loopback.`);
    }
  } else if (docker("network", "create", "--driver", "bridge", "--opt", `${bindOption}=127.0.0.1`, network).status !== 0) {
    throw new Error(`Could not create the isolated loopback network ${network}.`);
  }
}

supabase(command);
if (command === "stop") {
  console.log("Version A local Supabase stopped.");
} else {
  const status = parseEnv(supabase("status", "-o", "env"));
  if (!status.SECRET_KEY?.startsWith("sb_secret_")) throw new Error("Local Supabase did not provide a server secret key.");
  const settings = {
    NEXT_PUBLIC_SUPABASE_URL: status.API_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: status.PUBLISHABLE_KEY,
    DATABASE_URL: status.DB_URL,
  };
  readEnvironment(settings);
  supabase("migration", "up", "--local");

  const path = fileURLToPath(new URL("../.env.local", import.meta.url));
  const file = (windows ? lstatSync : statSync)(path, { throwIfNoEntry: false });
  if (file) {
    if (windows) {
      if (!file.isFile()) throw new Error(".env.local must be a regular file on Windows.");
      assertPrivateWindowsEnv(path);
    } else if (file.mode & 0o077) {
      throw new Error("Restrict .env.local file permissions before using local credentials.");
    }

    const existing = parseEnv(readFileSync(path, "utf8"));
    if (!Object.entries(settings).every(([key, value]) => existing[key] === value) ||
      (existing.SUPABASE_SECRET_KEY !== undefined && existing.SUPABASE_SECRET_KEY !== status.SECRET_KEY)) {
      throw new Error("Existing .env.local does not match Version A's local stack; it was not changed.");
    }
    if (existing.SUPABASE_SECRET_KEY === undefined) {
      appendFileSync(path, `\nSUPABASE_SECRET_KEY=${JSON.stringify(status.SECRET_KEY)}\n`);
    }
  } else {
    const lines = Object.entries({ ...settings, SUPABASE_SECRET_KEY: status.SECRET_KEY })
      .map(([key, value]) => `${key}=${JSON.stringify(value)}`);
    const contents = `${lines.join("\n")}\n`;
    if (windows) writePrivateWindowsEnv(path, contents);
    else writeFileSync(path, contents, { flag: "wx", mode: 0o600 });
  }
  console.log("Version A Supabase is ready. Local settings are in .env.local.");
}
