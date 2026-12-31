// Takes the screenshots in docs/images from the real application, with the invented data in data.mjs, in a
// data folder of its own that is deleted afterwards, so your own projects are never touched or shown.
//
//   npm run screenshots                 build, then every screenshot
//   npm run screenshots -- invoice      only those named
//
// The interface's clock is set to data.mjs's NOW, so the dates and the running timer are the same every time.

import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { _electron as electron } from "playwright-core";
import { NOW, PROJECTS, RUNNING, SESSIONS, SETTINGS } from "./data.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT = join(ROOT, "docs", "images");
const WIDTH = 1280;
const HEIGHT = 800;

const nav = (page, name) =>
  page.getByRole("button", { name, exact: true }).first().click();

const SHOTS = {
  dashboard: async (page) => {
    await nav(page, "Dashboard");
    await page.getByText("Running").first().waitFor();
  },
  timesheet: async (page) => {
    await nav(page, "Timesheet");
    await page.getByText("Fixes after client review").waitFor();
  },
  invoice: async (page) => {
    await nav(page, "Reports");
    await page.getByRole("button", { name: "Invoice", exact: true }).click();
    await page
      .getByRole("combobox")
      .first()
      .selectOption({ label: PROJECTS[1].name });
    await page.getByText(PROJECTS[1].client_details.split("\n")[0]).waitFor();
  },
};

// Fills the empty database through the same bridge the interface uses.
async function seed(page) {
  await page.evaluate(
    async ({ settings, projects, sessions }) => {
      const request = window.jurnataru.request;
      for (const [key, value] of Object.entries(settings)) {
        await request("settings:update", key, value);
      }
      const ids = [];
      for (const project of projects) {
        await request("projects:create", project);
        const all = await request("projects:getAll");
        ids.push(all.find((p) => p.name === project.name).id);
      }
      for (const [day, project, start, minutes, notes, manual] of sessions) {
        const [h, m] = start.split(":").map(Number);
        const from = new Date(2026, 10, day, h, m);
        const session = {
          project_id: ids[project],
          start_time: from.toISOString(),
          end_time: new Date(from.getTime() + minutes * 60_000).toISOString(),
          duration_seconds: minutes * 60,
          notes,
        };
        if (manual) {
          await request("sessions:addManual", session);
        } else {
          // A timer session, moved to its invented time.
          const { id } = await request("sessions:start", ids[project]);
          await request("sessions:stop", id);
          await request("sessions:update", { id, ...session });
        }
      }
    },
    { settings: SETTINGS, projects: PROJECTS, sessions: SESSIONS },
  );
}

const wanted = process.argv.slice(2);
const names = wanted.length ? wanted : Object.keys(SHOTS);
const unknown = names.filter((name) => !SHOTS[name]);
if (unknown.length) {
  console.error(
    `No screenshot called ${unknown.join(", ")}. There are: ${Object.keys(SHOTS).join(", ")}.`,
  );
  process.exit(2);
}

const dataDir = mkdtempSync(join(tmpdir(), "jurnataru-screenshots-"));
const app = await electron.launch({
  cwd: ROOT,
  args: [
    ".",
    `--user-data-dir=${dataDir}`,
    "--lang=en-GB",
    "--force-device-scale-factor=2",
  ],
});

try {
  const page = await app.firstWindow();
  await page.waitForLoadState("domcontentloaded");
  await app.evaluate(
    ({ BrowserWindow }, [width, height]) => {
      BrowserWindow.getAllWindows()[0].setContentSize(width, height);
    },
    [WIDTH, HEIGHT],
  );

  await seed(page);

  // The clock starts when the timer did, then moves on to NOW once the timer is running.
  await page.clock.install({ time: RUNNING.since });
  await page.reload();
  await page
    .getByRole("button", {
      name: `Start timer on ${PROJECTS[RUNNING.project].name}`,
    })
    .click();
  await page.clock.fastForward(NOW.getTime() - RUNNING.since.getTime());

  mkdirSync(OUT, { recursive: true });
  for (const name of names) {
    await SHOTS[name](page);
    await page.mouse.move(0, HEIGHT - 1);
    await page.waitForTimeout(300);
    await page.screenshot({ path: join(OUT, `${name}.png`) });
    console.log(`docs/images/${name}.png`);
  }
} finally {
  await app.close();
  rmSync(dataDir, { recursive: true, force: true });
}
