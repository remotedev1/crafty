#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";

const projectRoot = process.cwd();
const failures = [];
const pass = (message) => console.log(`✓ ${message}`);
const fail = (message) => failures.push(message);

function read(relative) {
  return fs.readFileSync(path.join(projectRoot, relative), "utf8");
}

function walk(directory, predicate) {
  const items = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) items.push(...walk(full, predicate));
    else if (predicate(full)) items.push(full);
  }
  return items;
}

function routeFromPage(file) {
  const relative = path.relative(path.join(projectRoot, "src/app"), path.dirname(file));
  return `/${relative.split(path.sep).join("/")}`;
}

function routeFromApi(file) {
  const relative = path.relative(path.join(projectRoot, "src/app/api"), path.dirname(file));
  return `/api/${relative.split(path.sep).join("/")}`;
}

const policySource = read("src/modules/auth/authorization/policy-registry.ts");
const routePolicies = new Map(
  [
    ...policySource.matchAll(
      /^\s*"((?:\/admin|\/account)[^"]*)":\s*\{\s*(?:authenticated:\s*true|permission:\s*PERMISSIONS\.([A-Za-z0-9_]+))/gm,
    ),
  ].map((match) => [match[1], match[2] ?? "AUTHENTICATED"]),
);

const adminPages = walk(path.join(projectRoot, "src/app/admin"), (file) =>
  file.endsWith(`${path.sep}page.tsx`),
);

for (const file of adminPages) {
  const route = routeFromPage(file);
  const source = fs.readFileSync(file, "utf8");
  const local = source.match(/requirePermission\(\s*PERMISSIONS\.([A-Za-z0-9_]+)/)?.[1];
  const canonical = routePolicies.get(route);

  if (!canonical) fail(`Missing canonical admin route policy: ${route}`);
  if (!local) fail(`Missing page-local requirePermission(): ${route}`);
  if (canonical && canonical !== "AUTHENTICATED" && local && canonical !== local) {
    fail(`Admin permission drift: ${route} (${local} != ${canonical})`);
  }
}
if (!failures.length)
  pass(`${adminPages.length} admin pages have aligned canonical + local guards`);

const apiPolicySource = read("src/modules/auth/authorization/api-policy.ts");
const apiPolicies = new Set(
  [...apiPolicySource.matchAll(/^\s*"((?:GET|POST|PUT|PATCH|DELETE) \/api\/[^"]+)":/gm)].map(
    (match) => match[1],
  ),
);
const apiFiles = walk(path.join(projectRoot, "src/app/api"), (file) =>
  file.endsWith(`${path.sep}route.ts`),
);
const physicalApi = new Set();
for (const file of apiFiles) {
  const source = fs.readFileSync(file, "utf8");
  const route = routeFromApi(file);
  for (const method of ["GET", "POST", "PUT", "PATCH", "DELETE"]) {
    if (new RegExp(`export\\s+(?:async\\s+)?function\\s+${method}\\b`).test(source)) {
      physicalApi.add(`${method} ${route}`);
    }
  }
  const delegated = source.match(/export\s+const\s*\{\s*([^}]+)\s*\}\s*=/)?.[1] ?? "";
  for (const method of ["GET", "POST", "PUT", "PATCH", "DELETE"]) {
    if (new RegExp(`\\b${method}\\b`).test(delegated)) physicalApi.add(`${method} ${route}`);
  }
}
for (const key of physicalApi) if (!apiPolicies.has(key)) fail(`Unclassified API method: ${key}`);
for (const key of apiPolicies) if (!physicalApi.has(key)) fail(`Stale API policy: ${key}`);
if (
  [...physicalApi].every((key) => apiPolicies.has(key)) &&
  physicalApi.size === apiPolicies.size
) {
  pass(`${physicalApi.size} API methods are classified`);
}

const actionPolicySource = read("src/modules/auth/authorization/server-action-policy.ts");
const actionMappings = new Set(
  [...actionPolicySource.matchAll(/^\s*"(src\/[^"]+#[A-Za-z0-9_]+)":\s*"[^"]+"/gm)].map(
    (match) => match[1],
  ),
);
const sourceFiles = walk(path.join(projectRoot, "src"), (file) => /\.(ts|tsx)$/.test(file));
const physicalActions = new Set();
for (const file of sourceFiles) {
  const source = fs.readFileSync(file, "utf8");
  if (!/["']use server["'];/.test(source)) continue;
  const relative = path.relative(projectRoot, file).split(path.sep).join("/");
  for (const match of source.matchAll(/export\s+async\s+function\s+([A-Za-z0-9_]+)\s*\(/g)) {
    physicalActions.add(`${relative}#${match[1]}`);
  }
}
for (const key of physicalActions)
  if (!actionMappings.has(key)) fail(`Unclassified Server Action: ${key}`);
for (const key of actionMappings)
  if (!physicalActions.has(key)) fail(`Stale Server Action mapping: ${key}`);
if (
  [...physicalActions].every((key) => actionMappings.has(key)) &&
  physicalActions.size === actionMappings.size
) {
  pass(`${physicalActions.size} Server Actions are classified`);
}

const authSource = read("src/lib/auth.ts");
if (!authSource.includes("betterAuth("))
  fail("Better Auth is no longer the canonical auth provider");
else pass("Better Auth remains the canonical auth provider");

const allAuthRelevant = [
  ...sourceFiles,
  ...walk(path.join(projectRoot, "tests"), (file) => /\.(ts|tsx)$/.test(file)),
];

const forbiddenPatterns = [
  [/return\s+true\s*;?\s*\/\/\s*(?:auth|permission|rbac)\s*bypass/i, "auth bypass placeholder"],
  [/TODO:\s*(?:disable|bypass|skip)\s+(?:auth|permission|rbac)/i, "security TODO bypass"],
  [/hard[- ]?coded\s+(?:admin|super admin)\s+bypass/i, "hard-coded admin bypass"],
];

for (const file of allAuthRelevant) {
  const source = fs.readFileSync(file, "utf8");
  for (const [pattern, label] of forbiddenPatterns) {
    if (pattern.test(source)) {
      fail(`${label}: ${path.relative(projectRoot, file)}`);
    }
  }
}
if (!failures.some((message) => /bypass|TODO/.test(message))) {
  pass("No obvious auth bypass placeholders found");
}

if (failures.length) {
  console.error("\nAuthorization static verification FAILED:");
  for (const message of failures) console.error(`✗ ${message}`);
  process.exit(1);
}

console.log("\nAuthorization static verification passed.");
