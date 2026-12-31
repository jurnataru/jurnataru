# Jurnataru

Time tracking and invoicing for freelancers, on your own computer: start a timer for a project, and turn the hours
into an invoice or a timesheet in PDF or Excel.

*Jurnataru* is Sicilian for someone who works, and is paid, *a jurnata*: by the day.

![The Dashboard, with a timer running on one project and the time and money tracked today](docs/images/dashboard.png)

## What it does

- **Projects and timers**: each project has its client, hourly rate and currency. One click starts its timer, or
  switches the running timer to it; the Dashboard shows what you have tracked and earned today. A timer left
  running when the app closes is recovered when it opens again, and one running past midnight is split into two
  days.
- **Timesheet**: every session by day, with notes, filtered by project and period; sessions can be added by hand,
  edited or deleted.
- **Invoices and timesheets**: for any period and project, previewed in the app and exported as PDF or Excel.
  Invoices carry your details and the client's, are numbered in sequence from the prefix you choose, add VAT or
  another tax at your rate, and can list every session.
- **Your data stays with you**: everything is kept in one SQLite file on your computer. There is no account, no
  cloud service and no telemetry; the only connection the app makes is to look for updates.
- Each session billed rounded up to the minute, ten currencies, archived projects kept with their history, and a
  guide inside the app.

![An invoice for one project, with VAT, previewed before it is exported](docs/images/invoice.png)

![The Timesheet, with the sessions of the last seven days grouped by day](docs/images/timesheet.png)

## Download

From the [latest release](https://github.com/jurnataru/jurnataru/releases/latest):

- **Windows 10 and 11**: `Jurnataru-Windows-Setup.exe`, installed for your user with no administrator rights.
- **macOS** (experimental): `Jurnataru-Mac-arm64.dmg` for Apple silicon, `Jurnataru-Mac-x64.dmg` for Intel.
- **Linux** (experimental): `Jurnataru-Linux.AppImage`; make it executable, then run it.

The installers are not signed with a certificate yet, so the first time:

- on **Windows**, SmartScreen says it protected your PC: choose *More info*, then *Run anyway*;
- on **macOS**, the app can't be opened: open *System Settings → Privacy & Security* and choose *Open Anyway*.

Installed copies on Windows and Linux update themselves; on macOS, download each new version from the releases page.

## Building from source

Prerequisites: Node.js 22 or later.

```
npm install
npm run dev
```

`npm test` runs the unit tests, `npm run lint` the linter and `npm run typecheck` the type check; GitHub Actions
runs them on every push and pull request, and packages the app for Windows to check it
(`.github/workflows/ci.yml`). After `npm run build`, `npx electron-builder --win` (or `--mac`, `--linux`) makes an
installer in `release/`. Releases are built by `.github/workflows/release.yml`, started by hand.

`npm run screenshots` takes the images in `docs/images` again, from the real app with invented data.

## Layout

- `src/`: the React and TypeScript interface
- `electron/`: the main process: the SQLite database, updates, the help window, and the bridge (`bridge.ts`) that
  lists everything the interface may ask of it
- `scripts/`: the build step that collects the licences of the libraries in the app, the check of a packaged app,
  and the screenshots
- `help.html`: the guide shown inside the app

## Contributing

Bug reports, ideas and pull requests are welcome; see `CONTRIBUTING.md`. Contributors sign a contributor licence
agreement (`CLA.md`) once, when they open their first pull request. Security problems are reported privately, as
described in `SECURITY.md`.

## Licence

Jurnataru is free software, released under the GNU General Public License, version 3 only (`LICENSE`).
The licences of the libraries it is built with are shown in the app, under Settings → About.
