import assert from "node:assert/strict";
import { ESLint } from "eslint";

const eslint = new ESLint();

async function lintImport(filePath, importPath) {
  const [result] = await eslint.lintText(
    `import { value } from ${JSON.stringify(importPath)};\nvoid value;\n`,
    { filePath },
  );
  return result.messages.filter(
    ({ ruleId, severity }) =>
      ruleId === "no-restricted-imports" && severity === 2,
  );
}

const forbiddenImports = [
  ["src/app/messages/actions.ts", "../../lib/db"],
  ["src/app/lost-pets/reports/other/page.tsx", "../../../../lib/db"],
  ["src/app/api/health/route.ts", "@prisma/client"],
  ["src/app/api/geocode/route.ts", "@supabase/supabase-js"],
  ["src/components/explore-map.tsx", "../lib/db.ts"],
  ["src/components/explore-map.tsx", "@/lib/auth"],
  ["src/components/explore-map.tsx", "../lib/environment"],
  ["src/components/explore-map.tsx", "../lib/server-photos"],
  ["src/lib/spotting-matches.ts", "./find-spotting-matches"],
  ["src/lib/spotting-matches.ts", "next/navigation"],
  ["src/lib/lost-reports.ts", "@supabase/supabase-js"],
  ["src/lib/lost-reports.ts", "@prisma/client"],
];

for (const [filePath, importPath] of forbiddenImports) {
  assert.ok(
    (await lintImport(filePath, importPath)).length > 0,
    `Expected ${filePath} to reject ${importPath}`,
  );
}

const allowedImports = [
  ["src/app/api/health/route.ts", "../../../lib/db"],
  ["src/app/lost-pets/reports/[id]/page.tsx", "../../../../lib/db"],
  ["src/app/lost-pets/actions.ts", "../../lib/lost-reports"],
  ["src/components/spotting-matches.tsx", "../lib/find-spotting-matches"],
  ["src/components/explore-map.tsx", "../lib/map-request"],
  ["src/lib/lost-reports.ts", "./db"],
  ["src/lib/conversations.ts", "@prisma/client"],
  ["src/lib/db.ts", "@prisma/adapter-pg"],
  ["src/lib/auth.ts", "@supabase/ssr"],
  ["src/lib/server-photos.ts", "@supabase/supabase-js"],
];

for (const [filePath, importPath] of allowedImports) {
  assert.equal(
    (await lintImport(filePath, importPath)).length,
    0,
    `Expected ${filePath} to allow ${importPath}`,
  );
}

console.log(
  `PASS: ${forbiddenImports.length} forbidden and ${allowedImports.length} allowed imports match module boundaries.`,
);
