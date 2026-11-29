import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const source = "src/**/*.{js,jsx,ts,tsx}";
const components = "src/components/**/*.{js,jsx,ts,tsx}";
const libraries = "src/lib/**/*.{js,jsx,ts,tsx}";
const libraryFiles = names => names.map(name => `src/lib/${name}.ts`);
const adapters = ["auth", "db", "environment", "geocoding-origin", "server-photos"];
const serverOperations = [
  "account", "conversations", "find-spotting-matches", "geocoding",
  "lost-reports", "map-activity", "reunions", "spottings",
];

function modules(names) {
  return `(?:^|/)(?:${names.join("|")})(?:\\.[cm]?[jt]sx?)?$`;
}

const prisma = { regex: "^(?:@prisma/|pg(?:/|$))", message: "Use the server persistence boundary." };
const supabase = { regex: "^@supabase/", message: "Use the Auth or Storage adapter." };
const database = { regex: modules(["db"]), message: "Call a server operation instead of importing the database." };
const serverAdapters = { regex: modules(adapters), message: "Keep server adapters out of presentation and shared code." };
const serverLogic = { regex: modules(serverOperations), message: "Keep shared helpers independent of server operations." };
const framework = { regex: "^(?:next|react)(?:/|$)", message: "Keep shared helpers independent of the web framework." };

function restrict(files, patterns, ignores = []) {
  return { files, ignores, rules: { "no-restricted-imports": ["error", { patterns }] } };
}

export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  globalIgnores([".next/**", "next-env.d.ts"]),
  restrict([source], [prisma, supabase, database]),
  restrict(libraryFiles(serverOperations), [prisma, supabase]),
  restrict(libraryFiles(["db", "conversations", "map-activity", "reunions"]), [supabase]),
  restrict(libraryFiles(["auth", "server-photos"]), [prisma, database]),
  restrict([components], [prisma, supabase, serverAdapters]),
  restrict([libraries], [prisma, supabase, serverAdapters, serverLogic, framework], libraryFiles([
    ...adapters, ...serverOperations,
  ])),
  // The tested app has two existing server entry points with direct reads.
  restrict([
    "src/app/api/health/route.ts",
    "src/app/lost-pets/reports/[[]id[]]/page.tsx",
  ], [prisma, supabase]),
]);
