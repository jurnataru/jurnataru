// Checks a packaged copy of the app without opening a window: the files it reads at run time are there, and
// the bundled better-sqlite3, built for the bundled Electron, loads from the asar and opens a database.
//
//   node scripts/smoke-check.mjs <folder with the executable>    e.g. release/1.0.0/win-unpacked

import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";

const appDir = process.argv[2];
if (!appDir) {
  console.error("Give the folder of the packaged app.");
  process.exit(2);
}

const executable = readdirSync(appDir).find((name) =>
  /^Jurnataru(\.exe)?$/.test(name),
);
const resources = path.join(appDir, "resources");
const required = [
  executable && path.join(appDir, executable),
  ...["app.asar", "help.html", "LICENSE.txt"].map((name) =>
    path.join(resources, name),
  ),
];

let failed = false;
for (const file of required) {
  if (!file || !existsSync(file)) {
    console.error(
      `Missing: ${file ?? `the Jurnataru executable in ${appDir}`}`,
    );
    failed = true;
  }
}
if (failed) process.exit(1);

// ELECTRON_RUN_AS_NODE makes the executable a plain Node.js that can still read inside the asar.
const probe = `
  const path = require("node:path");
  const asar = path.join(process.resourcesPath, "app.asar");
  const Database = require(path.join(asar, "node_modules", "better-sqlite3"));
  const db = new Database(":memory:");
  const { answer } = db.prepare("select 6 * 7 as answer").get();
  db.close();
  if (answer !== 42) throw new Error("unexpected answer " + answer);
  require("node:fs").readFileSync(path.join(asar, "dist", "third-party-licenses.txt"));
  console.log("better-sqlite3 opens a database in Electron " + process.versions.electron);
`;
execFileSync(path.join(appDir, executable), ["-e", probe], {
  env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" },
  stdio: "inherit",
});
console.log("The packaged app is complete.");
