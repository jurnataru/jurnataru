import { createRequire } from "node:module";
import path from "node:path";
import { app } from "electron";
import { defaultInvoicePrefix } from "../src/utils/invoicePrefix";

const require = createRequire(import.meta.url);
const Database = require("better-sqlite3");

const dbPath = path.join(app.getPath("userData"), "jurnataru.db");
const db = new Database(dbPath);

db.pragma("journal_mode = WAL");

// ─── MIGRATIONS ────────────────────────────────────────

const initMigrations = () => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS migrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      version INTEGER NOT NULL UNIQUE,
      applied_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);
};

const getCurrentVersion = (): number => {
  const row = db
    .prepare("SELECT MAX(version) as version FROM migrations")
    .get() as { version: number | null };
  return row?.version ?? 0;
};

const applyMigrations = () => {
  initMigrations();
  const version = getCurrentVersion();

  // Migration 1 – schema iniziale
  if (version < 1) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS projects (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        client_name TEXT DEFAULT '',
        client_details TEXT DEFAULT '',
        hourly_rate REAL DEFAULT 0,
        currency TEXT DEFAULT 'GBP',
        color TEXT DEFAULT '#3B82F6',
        is_active INTEGER DEFAULT 1,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        project_id INTEGER NOT NULL,
        start_time TEXT NOT NULL,
        end_time TEXT,
        duration_seconds INTEGER DEFAULT 0,
        notes TEXT DEFAULT '',
        is_manual INTEGER DEFAULT 0,
        FOREIGN KEY (project_id) REFERENCES projects(id)
      );

      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT
      );
    `);

    const insertSetting = db.prepare(`
      INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)
    `);
    insertSetting.run("freelancer_name", "");
    insertSetting.run("company_name", "");
    insertSetting.run("vat_number", "");
    insertSetting.run("address", "");
    insertSetting.run("default_currency", "GBP");
    insertSetting.run("invoice_prefix", defaultInvoicePrefix());
    insertSetting.run("invoice_counter", "0");

    db.prepare("INSERT INTO migrations (version) VALUES (?)").run(1);
  }

  // Migration 2 – pronta per logo in futuro
  if (version < 2) {
    db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)").run(
      "logo_base64",
      "",
    );
    db.prepare("INSERT INTO migrations (version) VALUES (?)").run(2);
  }

  // Migration 3 – tax settings
  if (version < 3) {
    const insertSetting = db.prepare(
      "INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)",
    );
    insertSetting.run("tax_enabled", "0");
    insertSetting.run("tax_rate", "20");
    insertSetting.run("tax_label", "VAT");
    db.prepare("INSERT INTO migrations (version) VALUES (?)").run(3);
  }

  // Future migrations go here:
  // if (version < 4) { ... }
};

applyMigrations();

// ─── INTERFACES ────────────────────────────────────────

interface SessionRow {
  id: number;
  project_id: number;
  start_time: string;
  end_time: string | null;
  duration_seconds: number;
}

interface SettingRow {
  key: string;
  value: string;
}

// ─── PROJECTS ──────────────────────────────────────────

export const getAllProjects = () => {
  return db
    .prepare(
      "SELECT * FROM projects WHERE is_active = 1 ORDER BY created_at DESC",
    )
    .all();
};

export const getAllProjectsIncludingArchived = () => {
  return db.prepare("SELECT * FROM projects ORDER BY created_at DESC").all();
};

export const createProject = (data: {
  name: string;
  client_name: string;
  client_details: string;
  hourly_rate: number;
  currency: string;
  color: string;
}) => {
  const result = db
    .prepare(
      `
    INSERT INTO projects (name, client_name, client_details, hourly_rate, currency, color)
    VALUES (@name, @client_name, @client_details, @hourly_rate, @currency, @color)
  `,
    )
    .run(data);
  return db
    .prepare("SELECT * FROM projects WHERE id = ?")
    .get(result.lastInsertRowid);
};

export const updateProject = (data: {
  id: number;
  name: string;
  client_name: string;
  client_details: string;
  hourly_rate: number;
  currency: string;
  color: string;
}) => {
  db.prepare(
    `
    UPDATE projects
    SET name = @name, client_name = @client_name, client_details = @client_details,
        hourly_rate = @hourly_rate, currency = @currency, color = @color
    WHERE id = @id
  `,
  ).run(data);
  return db.prepare("SELECT * FROM projects WHERE id = ?").get(data.id);
};

export const archiveProject = (id: number) => {
  db.prepare("UPDATE projects SET is_active = 0 WHERE id = ?").run(id);
};

// ─── SESSIONS ──────────────────────────────────────────

export const getSessionsByProject = (projectId: number) => {
  return db
    .prepare(
      `
    SELECT * FROM sessions
    WHERE project_id = ?
    ORDER BY start_time DESC
  `,
    )
    .all(projectId);
};

export const getSessionsByDateRange = (startDate: string, endDate: string) => {
  return db
    .prepare(
      `
    SELECT s.*, p.name as project_name, p.hourly_rate, p.currency, p.color
    FROM sessions s
    JOIN projects p ON s.project_id = p.id
    WHERE s.start_time >= ? AND s.start_time <= ?
    ORDER BY s.start_time DESC
  `,
    )
    .all(startDate, endDate);
};

export const getSessionsByDateRangeActiveOnly = (
  startDate: string,
  endDate: string,
) => {
  return db
    .prepare(
      `
    SELECT s.*, p.name as project_name, p.hourly_rate, p.currency, p.color
    FROM sessions s
    JOIN projects p ON s.project_id = p.id
    WHERE s.start_time >= ? AND s.start_time <= ?
      AND p.is_active = 1
    ORDER BY s.start_time DESC
  `,
    )
    .all(startDate, endDate);
};

export const startSession = (projectId: number) => {
  const startTime = new Date().toISOString();
  const result = db
    .prepare(
      `
    INSERT INTO sessions (project_id, start_time)
    VALUES (?, ?)
  `,
    )
    .run(projectId, startTime);
  return db
    .prepare("SELECT * FROM sessions WHERE id = ?")
    .get(result.lastInsertRowid);
};

export const stopSession = (sessionId: number) => {
  const session = db
    .prepare("SELECT * FROM sessions WHERE id = ?")
    .get(sessionId) as SessionRow | undefined;
  if (!session) return null;
  // Already closed (e.g. by a midnight split): never overwrite its end time
  if (session.end_time) return session;

  const endTime = new Date().toISOString();
  const durationSeconds = Math.floor(
    (new Date(endTime).getTime() - new Date(session.start_time).getTime()) /
      1000,
  );

  db.prepare(
    `
    UPDATE sessions
    SET end_time = ?, duration_seconds = ?
    WHERE id = ?
  `,
  ).run(endTime, durationSeconds, sessionId);

  return db.prepare("SELECT * FROM sessions WHERE id = ?").get(sessionId);
};

// Splits an open session at every local midnight it has crossed, so each
// session belongs to a single day. Returns the session that is still open.
export const splitSessionAtMidnight = db.transaction(
  (sessionId: number): SessionRow | null => {
    let session = db
      .prepare("SELECT * FROM sessions WHERE id = ?")
      .get(sessionId) as SessionRow | undefined;
    if (!session || session.end_time) return session ?? null;

    const now = new Date();
    for (;;) {
      const start = new Date(session.start_time);
      const midnight = new Date(start);
      midnight.setHours(24, 0, 0, 0);
      if (midnight > now) return session;

      db.prepare(
        "UPDATE sessions SET end_time = ?, duration_seconds = ? WHERE id = ?",
      ).run(
        midnight.toISOString(),
        Math.floor((midnight.getTime() - start.getTime()) / 1000),
        session.id,
      );
      const result = db
        .prepare("INSERT INTO sessions (project_id, start_time) VALUES (?, ?)")
        .run(session.project_id, midnight.toISOString());
      session = db
        .prepare("SELECT * FROM sessions WHERE id = ?")
        .get(result.lastInsertRowid) as SessionRow;
    }
  },
);

export const addManualSession = (data: {
  project_id: number;
  start_time: string;
  end_time: string;
  duration_seconds: number;
  notes: string;
}) => {
  const result = db
    .prepare(
      `
    INSERT INTO sessions (project_id, start_time, end_time, duration_seconds, notes, is_manual)
    VALUES (@project_id, @start_time, @end_time, @duration_seconds, @notes, 1)
  `,
    )
    .run(data);
  return db
    .prepare("SELECT * FROM sessions WHERE id = ?")
    .get(result.lastInsertRowid);
};

export const deleteSession = (id: number) => {
  db.prepare("DELETE FROM sessions WHERE id = ?").run(id);
};

export const getOpenSession = () => {
  return db
    .prepare(
      `
    SELECT s.*, p.name as project_name
    FROM sessions s
    JOIN projects p ON s.project_id = p.id
    WHERE s.end_time IS NULL
    LIMIT 1
  `,
    )
    .get();
};

export const updateSession = (data: {
  id: number;
  project_id: number;
  start_time: string;
  end_time: string;
  duration_seconds: number;
  notes: string;
}) => {
  db.prepare(
    `
    UPDATE sessions
    SET project_id = @project_id,
        start_time = @start_time,
        end_time   = @end_time,
        duration_seconds = @duration_seconds,
        notes      = @notes
    WHERE id = @id
  `,
  ).run(data);
  return db.prepare("SELECT * FROM sessions WHERE id = ?").get(data.id);
};

// ─── SETTINGS ──────────────────────────────────────────

export const getAllSettings = () => {
  const rows = db.prepare("SELECT * FROM settings").all() as SettingRow[];
  return rows.reduce(
    (acc, row) => {
      acc[row.key] = row.value;
      return acc;
    },
    {} as Record<string, string>,
  );
};

export const updateSetting = (key: string, value: string) => {
  db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)").run(
    key,
    value,
  );
};

export default db;
