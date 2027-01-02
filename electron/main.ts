import { app, BrowserWindow, ipcMain, dialog, Menu, shell } from "electron";
import type {
  BeforeSendResponse,
  OnBeforeSendHeadersListenerDetails,
} from "electron";
import { fileURLToPath } from "node:url";
import path from "node:path";
import fs from "node:fs";
import { createRequire } from "node:module";
import {
  getAllProjects,
  getAllProjectsIncludingArchived,
  createProject,
  updateProject,
  archiveProject,
  getSessionsByProject,
  getSessionsByDateRange,
  getSessionsByDateRangeActiveOnly,
  startSession,
  stopSession,
  splitSessionAtMidnight,
  addManualSession,
  deleteSession,
  updateSession,
  getOpenSession,
  getAllSettings,
  updateSetting,
} from "./database";

const require = createRequire(import.meta.url);
const { autoUpdater } = require("electron-updater");

// Built to dist-electron/main.js; the interface is built to dist/, next to it.
const buildDir = path.dirname(fileURLToPath(import.meta.url));
const projectDir = path.join(buildDir, "..");
const rendererDir = path.join(projectDir, "dist");
// Set by vite-plugin-electron while `npm run dev` serves the interface.
const devServerUrl = process.env.VITE_DEV_SERVER_URL;
// Files in public/ are served by the dev server and copied into dist/ by the build.
const publicDir = devServerUrl ? path.join(projectDir, "public") : rendererDir;

let win: BrowserWindow | null = null;

function createWindow() {
  win = new BrowserWindow({
    title: "Jurnataru",
    icon: path.join(publicDir, "icon.ico"),
    width: 1100,
    height: 700,
    minWidth: 800,
    minHeight: 600,
    backgroundColor: "#F4F4F1",
    // The renderer draws its own title bar; Windows and Linux overlay the
    // native window controls on it, macOS keeps its traffic lights.
    titleBarStyle: "hidden",
    ...(process.platform !== "darwin" && {
      titleBarOverlay: { color: "#F4F4F1", symbolColor: "#6B6A64", height: 36 },
    }),
    webPreferences: {
      preload: path.join(buildDir, "preload.mjs"),
    },
  });

  win.on("closed", () => {
    win = null;
  });

  if (devServerUrl) win.loadURL(devServerUrl);
  else win.loadFile(path.join(rendererDir, "index.html"));
}

// ─── IPC HANDLERS ──────────────────────────────────────

ipcMain.handle("projects:getAll", () => getAllProjects());
ipcMain.handle("projects:create", (_, data) => createProject(data));
ipcMain.handle("projects:update", (_, data) => updateProject(data));
ipcMain.handle("projects:archive", (_, id) => archiveProject(id));
ipcMain.handle("projects:getAllIncludingArchived", () =>
  getAllProjectsIncludingArchived(),
);

ipcMain.handle("sessions:getByProject", (_, projectId) =>
  getSessionsByProject(projectId),
);
ipcMain.handle("sessions:getByDateRange", (_, startDate, endDate) =>
  getSessionsByDateRange(startDate, endDate),
);
ipcMain.handle("sessions:getByDateRangeActiveOnly", (_, startDate, endDate) =>
  getSessionsByDateRangeActiveOnly(startDate, endDate),
);
ipcMain.handle("sessions:start", (_, projectId) => startSession(projectId));
ipcMain.handle("sessions:stop", (_, sessionId) => stopSession(sessionId));
ipcMain.handle("sessions:splitAtMidnight", (_, sessionId) =>
  splitSessionAtMidnight(sessionId),
);
ipcMain.handle("sessions:addManual", (_, data) => addManualSession(data));
ipcMain.handle("sessions:delete", (_, id) => deleteSession(id));
ipcMain.handle("sessions:getOpen", () => getOpenSession());
ipcMain.handle("sessions:update", (_, data) => updateSession(data));

ipcMain.handle("settings:getAll", () => getAllSettings());
ipcMain.handle("settings:update", (_, key, value) => updateSetting(key, value));

// ─── HELP WINDOW ──────────────────────────────────────

let helpWin: BrowserWindow | null = null;

ipcMain.handle("open-help", (_, page?: string) => {
  const hash = page ?? "getting-started";

  if (helpWin && !helpWin.isDestroyed()) {
    helpWin.webContents.executeJavaScript(
      `window.navigateTo && window.navigateTo('${hash}');`,
    );
    helpWin.focus();
    return;
  }

  helpWin = new BrowserWindow({
    width: 900,
    height: 650,
    minWidth: 700,
    minHeight: 500,
    title: "Jurnataru — Help",
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  const helpPath = app.isPackaged
    ? path.join(process.resourcesPath, "help.html")
    : path.join(projectDir, "help.html");

  helpWin.loadFile(helpPath, { hash });
  helpWin.on("closed", () => {
    helpWin = null;
  });
});

ipcMain.handle("app:getVersion", () => app.getVersion());

// Written into the renderer build by scripts/thirdPartyLicences.ts; absent until the app is built.
ipcMain.handle("app:getThirdPartyLicences", () => {
  const file = path.join(rendererDir, "third-party-licenses.txt");
  return fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null;
});

// The GPL text; packaged as LICENSE.txt so the system opens it in a text editor
ipcMain.handle("open-license", () => {
  const licensePath = app.isPackaged
    ? path.join(process.resourcesPath, "LICENSE.txt")
    : path.join(projectDir, "LICENSE");
  shell.openPath(licensePath);
});

// ─── UPDATE NOTIFICATION ───────────────────────────────

// Stores the newly installed version so the renderer can pull it on demand.
let installedVersion: string | null = null;

function checkForRecentUpdate() {
  const versionFile = path.join(app.getPath("userData"), "jurnataru-version.json");
  const currentVersion = app.getVersion();

  try {
    if (fs.existsSync(versionFile)) {
      const { version: lastVersion } = JSON.parse(
        fs.readFileSync(versionFile, "utf8"),
      );
      if (lastVersion !== currentVersion) {
        // Store the new version — renderer will pull it when ready.
        installedVersion = currentVersion;
      }
    }
    // Save current version for future startups.
    fs.writeFileSync(versionFile, JSON.stringify({ version: currentVersion }));
  } catch {
    // Non-critical — fail silently.
  }
}

ipcMain.handle("app:checkUpdateNotification", () => {
  const version = installedVersion;
  installedVersion = null; // Clear after first read.
  return version;
});

// ─── SPELL CHECK ───────────────────────────────────────

// Electron downloads spelling dictionaries from Google: always on Linux, and on Windows for the languages the
// system has none for. Both calls must run as the session is created: once the app is ready, or with the
// `spellcheck` web preference, the download still starts. macOS only uses its own spell checker.
if (process.platform !== "darwin") {
  app.on("session-created", (session) => {
    session.setSpellCheckerEnabled(false);
    session.setSpellCheckerLanguages([]);
  });
}

// ─── APP LIFECYCLE ─────────────────────────────────────

// Closing the window quits, except on macOS, where an app stays open without windows until Cmd+Q and the
// Dock icon brings the window back.
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
app.on("activate", () => {
  if (!win) createWindow();
});

// ─── AUTO UPDATE ───────────────────────────────────────

type ReleaseNotes = string | { note: string | null }[] | null;

// GitHub release notes reach the updater as HTML; the message box shows plain text.
const releaseNotesText = (notes: ReleaseNotes | undefined): string => {
  const html = Array.isArray(notes)
    ? notes.map((n) => n.note ?? "").join("\n")
    : (notes ?? "");
  const text = html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<\/(p|li|h\d|ul|ol)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return text ? `\n\nWhat's new:\n${text}` : "";
};

const setupAutoUpdater = () => {
  if (!app.isPackaged) return;

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  // The updater sends a random ID, the same at every check, meant for staged rollouts. They are decided on this
  // computer, so the server doesn't need it.
  autoUpdater.netSession.webRequest.onBeforeSendHeaders(
    (
      details: OnBeforeSendHeadersListenerDetails,
      callback: (response: BeforeSendResponse) => void,
    ) => {
      const requestHeaders = Object.fromEntries(
        Object.entries(details.requestHeaders).filter(
          ([name]) => name.toLowerCase() !== "x-user-staging-id",
        ),
      );
      callback({ requestHeaders });
    },
  );

  autoUpdater.on(
    "update-available",
    (info: { version: string; releaseNotes?: ReleaseNotes }) => {
      const notes = releaseNotesText(info.releaseNotes);
      dialog.showMessageBox({
        type: "info",
        title: "Update Available",
        message: `Jurnataru v${info.version} is available.`,
        detail: `It will be downloaded in the background and installed when you quit the app.${notes}`,
        buttons: ["OK"],
      });
    },
  );

  autoUpdater.on(
    "update-downloaded",
    (info: { version: string; releaseNotes?: ReleaseNotes }) => {
      const notes = releaseNotesText(info.releaseNotes);
      dialog
        .showMessageBox({
          type: "info",
          title: "Update Ready",
          message: `Jurnataru v${info.version} is ready to install.`,
          detail: `Restart Jurnataru now to apply the update, or it will be installed automatically next time you quit.${notes}`,
          buttons: ["Restart Now", "Later"],
          defaultId: 0,
          cancelId: 1,
        })
        .then((result) => {
          if (result.response === 0) {
            autoUpdater.quitAndInstall();
          }
        });
    },
  );

  autoUpdater.on("error", (err: Error) => {
    console.error("Auto-updater error:", err);
  });

  setTimeout(() => {
    // A failure is reported through the "error" event above; the promise only repeats it.
    autoUpdater.checkForUpdates().catch(() => {});
  }, 3000);
};

// ─── STARTUP CHECK – open session from previous run ────

Menu.setApplicationMenu(null);
app.whenReady().then(async () => {
  createWindow();
  setupAutoUpdater();
  checkForRecentUpdate();

  const openSession = getOpenSession() as
    | { id: number; project_name: string; start_time: string }
    | undefined;

  if (openSession) {
    const startTime = new Date(openSession.start_time);
    const now = new Date();
    const hours = Math.floor((now.getTime() - startTime.getTime()) / 3600000);
    const minutes = Math.floor(
      ((now.getTime() - startTime.getTime()) % 3600000) / 60000,
    );
    const durationStr = hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;

    const result = await dialog.showMessageBox({
      type: "question",
      title: "Jurnataru – Timer was running",
      message: `The timer was running on "${openSession.project_name}" when the app was last closed.`,
      detail: `Started at ${startTime.toLocaleTimeString()} — approximately ${durationStr} ago.\n\nWhat would you like to do?`,
      buttons: ["Save hours up to now", "Discard session"],
      defaultId: 0,
      cancelId: 1,
    });

    if (result.response === 0) {
      // Split first so hours across midnight are attributed to the right day
      const current = splitSessionAtMidnight(openSession.id);
      if (current) stopSession(current.id);
    } else {
      deleteSession(openSession.id);
    }

    win?.webContents.send("recovery:complete");
  }
});
