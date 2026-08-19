import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { basename, resolve } from "node:path";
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

const databaseUrl = process.env.BACKUP_DATABASE_URL ?? process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("Set BACKUP_DATABASE_URL or DATABASE_URL before running a backup");

const backupDirectory = resolve(process.env.BACKUP_DIR ?? "backups");
await mkdir(backupDirectory, { recursive: true });

const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
const outputPath = resolve(backupDirectory, process.argv[2] ?? `crafty-${timestamp}.dump`);
const environment = postgresEnvironment(databaseUrl);

console.log(`Creating PostgreSQL custom-format backup: ${basename(outputPath)}`);
await run(
  "pg_dump",
  ["--format=custom", "--compress=6", "--no-owner", "--no-privileges", "--file", outputPath],
  environment,
);

// A successful pg_restore --list verifies that the custom archive is readable.
await run("pg_restore", ["--list", outputPath], environment);

const digest = createHash("sha256").update(await readFile(outputPath)).digest("hex");
await writeFile(`${outputPath}.sha256`, `${digest}  ${basename(outputPath)}\n`, "utf8");
console.log(`Backup verified. SHA-256: ${digest}`);
