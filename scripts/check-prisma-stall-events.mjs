import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();
const schemaPath = resolve(root, "prisma/schema.prisma");
const generatedDir = resolve(root, "src/generated/prisma/models");
const requiredModels = ["StallEvent", "StallEventReaction"];

if (!existsSync(schemaPath)) {
  console.error("[prisma] Prisma schema not found. Run this command from the Crafty project root.");
  process.exit(1);
}

const schema = readFileSync(schemaPath, "utf8");
const missingSchemaModels = requiredModels.filter(
  (model) => !new RegExp(`\\bmodel\\s+${model}\\s*\\{`).test(schema),
);
if (missingSchemaModels.length > 0) {
  console.error(`[prisma] Missing schema models: ${missingSchemaModels.join(", ")}.`);
  process.exit(1);
}

const missingGeneratedModels = requiredModels.filter(
  (model) => !existsSync(resolve(generatedDir, `${model}.ts`)),
);
if (missingGeneratedModels.length > 0) {
  console.error(
    `[prisma] Generated Prisma client is missing: ${missingGeneratedModels.join(", ")}. ` +
    "Run npm run db:generate, then restart the Next.js server.",
  );
  process.exit(1);
}

console.log("[prisma] Stall-event models exist in the schema and generated Prisma client.");
