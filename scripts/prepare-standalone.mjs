import {
  cpSync,
  existsSync,
  mkdirSync,
} from "node:fs";

function copyDirectory(
  source,
  destination,
) {
  if (!existsSync(source)) {
    console.warn(
      `Skipping missing directory: ${source}`,
    );
    return;
  }

  mkdirSync(destination, {
    recursive: true,
  });

  cpSync(source, destination, {
    recursive: true,
    force: true,
  });
}

copyDirectory(
  ".next/static",
  ".next/standalone/.next/static",
);

copyDirectory(
  "public",
  ".next/standalone/public",
);

console.log(
  "Standalone assets prepared.",
);