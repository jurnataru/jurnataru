// Vite plugin that writes third-party-licenses.txt into the renderer build: the licence of every npm package
// built into the application, which the installers must carry and Settings shows.
//
// The packages are those whose code Vite put in the interface bundle, the runtime dependencies of the main
// process (shipped as node_modules) with everything they depend on, the packages the stylesheet imports (Tailwind
// CSS and the Inter font, which Vite inlines without reporting them as modules), Electron (the runtime every
// installer ships) and Vite (whose module preload helper is in the bundle). A
// package's own licence files are used; one that ships none gets the standard text of its licence (the first of
// MIT, ISC, Apache-2.0, BSD-3-Clause, MPL-2.0 its expression allows), with its authors as the copyright holders.
// What electron-builder adds to the installers, which npm doesn't list, is in INSTALLER_PARTS.
// Chromium's own notices are in LICENSES.chromium.html, which Electron places next to the application.

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import type { Plugin } from "vite";

export const LICENCES_FILE = "third-party-licenses.txt";

const ROOT = path.join(import.meta.dirname, "..");
const STANDARD = path.join(ROOT, "scripts", "licenses");
const LICENCE_FILE =
  /^(licen[cs]e|copying|notice|unlicense|copyright)(?!.*\.spdx$)/i;
const FALLBACK_ORDER = ["MIT", "ISC", "Apache-2.0", "BSD-3-Clause", "MPL-2.0"];
const ALWAYS = ["electron", "vite"];
// Added by electron-builder 26: NSIS, its plug-ins and elevate.exe to the Windows installer, the runtime and
// usr/lib to the AppImage. To be checked against the installers when electron-builder changes its tools. Each text is
// scripts/licenses/installers/<name>.txt.
const INSTALLER_PARTS: { name: string; license: string; texts: string[] }[] = [
  { name: "NSIS", license: "Zlib, bzip2, CPL-1.0", texts: ["nsis"] },
  {
    name: "NSIS plug-ins UAC, WinShell, StdUtils and Nsis7z",
    license: "Zlib, freeware, LGPL-2.1",
    texts: ["nsis-plugins", "LGPL-2.1"],
  },
  { name: "Elevate", license: "MIT", texts: ["elevate"] },
  {
    name: "AppImage runtime",
    license: "MIT, BSD-2-Clause",
    texts: ["appimage-runtime", "squashfuse"],
  },
  { name: "libXss", license: "MIT", texts: ["libXss"] },
  { name: "libXtst", license: "MIT", texts: ["libXtst"] },
  {
    name: "libnotify, libgconf, libappindicator and libindicator",
    license: "LGPL-2.1, LGPL-2.0-or-later, GPL-3.0",
    texts: ["linux-libraries", "LGPL-2.1"],
  },
];
const STYLESHEET = path.join(ROOT, "src", "index.css");

interface LockEntry {
  dev?: boolean;
  devOptional?: boolean;
  license?: string;
}

interface Pkg {
  name: string;
  version: string;
  license: string;
  authors: string[];
  texts: string[];
}

const label = (pkg: Pkg) => `${pkg.name} ${pkg.version}`.trim();

const normalize = (text: string) =>
  text
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+$/gm, "")
    .trim();

const withoutEmails = (authors: string[]) =>
  authors
    .map((author) => author.replace(/\s*[<(][^>)]*[>)]/g, "").trim())
    .filter(Boolean);

// "node_modules/a/node_modules/@b/c/dist/x.js" → "node_modules/a/node_modules/@b/c"
function packagePath(file: string): string | null {
  const parts = path.relative(ROOT, file).split(/[\\/]/);
  let end = -1;
  for (let i = 0; i < parts.length; i++) {
    if (parts[i] === "node_modules" && parts[i + 1]) {
      end = parts[i + 1].startsWith("@") ? i + 2 : i + 1;
      i = end;
    }
  }
  return end === -1 ? null : parts.slice(0, end + 1).join("/");
}

function licenceFiles(dir: string): string[] {
  return readdirSync(dir)
    .filter(
      (name) =>
        LICENCE_FILE.test(name) && statSync(path.join(dir, name)).isFile(),
    )
    .sort()
    .map((name) => normalize(readFileSync(path.join(dir, name), "utf8")));
}

// The standard text of one licence the expression allows, the copyright line filled in with the authors.
function standardText(
  name: string,
  version: string,
  license: string,
  authors: string[],
): string {
  const id = FALLBACK_ORDER.find((candidate) =>
    new RegExp(`(^|[^\\w.-])${candidate}($|[^\\w.-])`).test(license),
  );
  if (!id) {
    throw new Error(
      `${name} ${version} has no licence file and no licence with a standard text: "${license}"`,
    );
  }
  const holders =
    authors.length > 0 ? authors.join(", ") : `the ${name} authors`;
  return normalize(readFileSync(path.join(STANDARD, `${id}.txt`), "utf8"))
    .replace(
      "Copyright (c) <year> <copyright holders>",
      `Copyright (c) ${holders}`,
    )
    .replace("Copyright (c) <year> <owner>.", `Copyright (c) ${holders}.`);
}

function describe(lockPath: string, entry: LockEntry | undefined): Pkg {
  const dir = path.join(ROOT, lockPath);
  const manifest = JSON.parse(
    readFileSync(path.join(dir, "package.json"), "utf8"),
  );
  const author =
    typeof manifest.author === "string"
      ? manifest.author
      : manifest.author?.name;
  const license: string =
    entry?.license ??
    (typeof manifest.license === "string" ? manifest.license : "");
  const authors = withoutEmails(author ? [author] : []);
  let texts = licenceFiles(dir);
  // Vite's licence file goes on with the licences of what its command line bundles, none of which is in
  // the application.
  if (manifest.name === "vite")
    texts = [texts[0].split(/\n# Licenses of bundled dependencies/)[0].trim()];
  if (texts.length === 0)
    texts = [standardText(manifest.name, manifest.version, license, authors)];
  return {
    name: manifest.name,
    version: manifest.version,
    license,
    authors,
    texts,
  };
}

const installerParts = (): Pkg[] =>
  INSTALLER_PARTS.map(({ name, license, texts }) => ({
    name,
    version: "",
    license,
    authors: [],
    texts: texts.map((file) =>
      normalize(
        readFileSync(path.join(STANDARD, "installers", `${file}.txt`), "utf8"),
      ),
    ),
  }));

function render(packages: Pkg[], installers: Pkg[]): string {
  // Each text once, after the packages that carry it; texts differing only in how their lines are wrapped
  // are the same text.
  const byText = new Map<string, { text: string; packages: Pkg[] }>();
  for (const pkg of [...packages, ...installers]) {
    for (const text of pkg.texts) {
      const key = text.replace(/\s+/g, " ");
      if (!byText.has(key)) byText.set(key, { text, packages: [] });
      byText.get(key)!.packages.push(pkg);
    }
  }
  const line = (pkg: Pkg) =>
    `${label(pkg)}  (${pkg.license || "see its licence below"})`;
  const rule = "=".repeat(80);
  const lines = [
    "Third-party software in Jurnataru",
    "",
    "Jurnataru is free software under the GNU General Public License, version 3. It is built with the",
    "software listed below, each under its own licence, whose text follows the list. The notices of",
    "Chromium, which Electron includes, are in the file LICENSES.chromium.html next to the application.",
    "",
    ...packages.map(line),
    "",
    "The installers for Windows and the AppImage for Linux also contain:",
    "",
    ...installers.map(line),
  ];
  for (const { text, packages: users } of byText.values()) {
    lines.push(
      "",
      rule,
      "",
      `Used by: ${users.map(label).join(", ")}`,
      "",
      text,
    );
  }
  return `${lines.join("\n")}\n`;
}

// A package whose browser build was bundled by its authors (ExcelJS ships one made with Browserify) carries other
// packages inside it. They are the names in the bundle's module map, and the package's own dependencies that the
// bundle names; a dependency only its Node build uses may be listed too, which costs nothing.
function prebuiltPackages(lockPath: string): string[] {
  const dir = path.join(ROOT, lockPath);
  const manifest = JSON.parse(
    readFileSync(path.join(dir, "package.json"), "utf8"),
  );
  const entry = typeof manifest.browser === "string" ? manifest.browser : null;
  if (!entry || !existsSync(path.join(dir, entry))) return [];
  const code = readFileSync(path.join(dir, entry), "utf8");
  if (!code.includes("MODULE_NOT_FOUND")) return [];

  const names = new Set<string>();
  for (const match of code.matchAll(
    /"((?:@[a-z0-9._-]+\/)?[a-z0-9][a-z0-9._-]*)(?:\/[^"]*)?":\d+/g,
  )) {
    names.add(match[1]);
  }
  for (const name of Object.keys(manifest.dependencies ?? {})) {
    if (code.includes(name)) names.add(name);
  }
  return [...names]
    .map((name) =>
      [`${lockPath}/node_modules/${name}`, `node_modules/${name}`].find(
        (candidate) => existsSync(path.join(ROOT, candidate, "package.json")),
      ),
    )
    .filter((candidate): candidate is string => candidate !== undefined);
}

export function thirdPartyLicences(): Plugin {
  return {
    name: "third-party-licences",
    apply: "build",
    generateBundle() {
      const lock = JSON.parse(
        readFileSync(path.join(ROOT, "package-lock.json"), "utf8"),
      );
      const entries: Record<string, LockEntry> = lock.packages;
      const paths = new Set<string>();

      for (const id of this.getModuleIds()) {
        const lockPath = packagePath(id.replace(/^\0/, "").split("?")[0]);
        if (lockPath && existsSync(path.join(ROOT, lockPath, "package.json")))
          paths.add(lockPath);
      }
      for (const [lockPath, entry] of Object.entries(entries)) {
        if (lockPath !== "" && !entry.dev && !entry.devOptional)
          paths.add(lockPath);
      }
      for (const name of ALWAYS) paths.add(`node_modules/${name}`);
      // @import "tailwindcss"; @import "@fontsource-variable/inter";
      const css = readFileSync(STYLESHEET, "utf8");
      for (const match of css.matchAll(
        /@import\s+["']((?:@[^/"']+\/)?[^./"'][^/"']*)/g,
      )) {
        paths.add(`node_modules/${match[1]}`);
      }
      for (const lockPath of [...paths]) {
        for (const inner of prebuiltPackages(lockPath)) paths.add(inner);
      }

      const packages = [...paths]
        .map((lockPath) => describe(lockPath, entries[lockPath]))
        .filter((pkg) => pkg.name !== "jurnataru")
        .sort(
          (a, b) =>
            a.name.localeCompare(b.name, "en") ||
            a.version.localeCompare(b.version, "en"),
        );
      // The same version installed in two places is listed once.
      const unique = packages.filter(
        (pkg, i) => i === 0 || label(packages[i - 1]) !== label(pkg),
      );

      this.emitFile({
        type: "asset",
        fileName: LICENCES_FILE,
        source: render(unique, installerParts()),
      });
    },
  };
}
