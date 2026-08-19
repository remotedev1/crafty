import { access } from "node:fs/promises";
import { resolve } from "node:path";
import { spawn } from "node:child_process";

import { postgresEnvironment } from "./postgres-env.mjs";

function run(command, args, environment) {
  return new Promise((resolvePromise, rejectPromise) => {
    const child = spawn(command, args, { env: environment, stdio: "inherit", windowsHide: true });
    child.once("error", (error) => rejectPromise(error));
    child.once("exit", (code) => {
      if (code === 0) resolvePromise();
      else rejectPromise(new Error(`${command} exited with code ${code ?? "unknown"}`));
    });
  });
}

const input = process.argv[2];
if (!input) throw new Error("Usage: npm run db:restore -- <backup.dump>");
if (process.env.ALLOW_DATABASE_RESTORE !== "YES") {
  throw new Error("Restore is destructive. Set ALLOW_DATABASE_RESTORE=YES explicitly.");
}

const databaseUrl = process.env.RESTORE_DATABASE_URL;
if (!databaseUrl) throw new Error("Set RESTORE_DATABASE_URL to the target PostgreSQL database");

const inputPath = resolve(input);
await access(inputPath);
const environment = postgresEnvironment(databaseUrl);

console.log("Validating backup archive...");
await run("pg_restore", ["--list", inputPath], environment);
console.log("Restoring archive into the explicitly configured target database...");
await run(
  "pg_restore",
  [
    "--clean",
    "--if-exists",
    "--no-owner",
    "--no-privileges",
    "--exit-on-error",
    inputPath,
  ],
  environment,
);
console.log("Restore completed. Run migrations and application smoke tests before routing traffic.");
