// The interface talks to the main process only through this module, over the bridge of electron/preload.ts.

const ipc = { invoke: window.jurnataru.request };

// ─── PROJECTS ──────────────────────────────────────────

export const api = {
  projects: {
    getAll: () => ipc.invoke("projects:getAll"),
    create: (data: {
      name: string;
      client_name: string;
      client_details: string;
      hourly_rate: number;
      currency: string;
      color: string;
    }) => ipc.invoke("projects:create", data),
    update: (data: {
      id: number;
      name: string;
      client_name: string;
      client_details: string;
      hourly_rate: number;
      currency: string;
      color: string;
    }) => ipc.invoke("projects:update", data),
    archive: (id: number) => ipc.invoke("projects:archive", id),
    getAllIncludingArchived: () =>
      ipc.invoke("projects:getAllIncludingArchived"),
  },

  sessions: {
    getByProject: (projectId: number) =>
      ipc.invoke("sessions:getByProject", projectId),
    getByDateRange: (startDate: string, endDate: string) =>
      ipc.invoke("sessions:getByDateRange", startDate, endDate),
    getByDateRangeActiveOnly: (startDate: string, endDate: string) =>
      ipc.invoke("sessions:getByDateRangeActiveOnly", startDate, endDate),
    start: (projectId: number) => ipc.invoke("sessions:start", projectId),
    stop: (sessionId: number) => ipc.invoke("sessions:stop", sessionId),
    splitAtMidnight: (sessionId: number) =>
      ipc.invoke("sessions:splitAtMidnight", sessionId),
    addManual: (data: {
      project_id: number;
      start_time: string;
      end_time: string;
      duration_seconds: number;
      notes: string;
    }) => ipc.invoke("sessions:addManual", data),
    delete: (id: number) => ipc.invoke("sessions:delete", id),
    update: (data: {
      id: number;
      project_id: number;
      start_time: string;
      end_time: string;
      duration_seconds: number;
      notes: string;
    }) => ipc.invoke("sessions:update", data),
    getOpen: () => ipc.invoke("sessions:getOpen"),
  },

  settings: {
    getAll: () => ipc.invoke("settings:getAll"),
    update: (key: string, value: string) =>
      ipc.invoke("settings:update", key, value),
  },

  openHelp: (page?: string) => ipc.invoke("open-help", page),
  openLicense: () => ipc.invoke("open-license"),
  getVersion: () => ipc.invoke("app:getVersion") as Promise<string>,
  getThirdPartyLicences: () =>
    ipc.invoke("app:getThirdPartyLicences") as Promise<string | null>,
  checkUpdateNotification: () =>
    ipc.invoke("app:checkUpdateNotification") as Promise<string | null>,
};

// ─── EVENTS ────────────────────────────────────────────

export const onRecoveryComplete = (callback: () => void): (() => void) =>
  window.jurnataru.listen("recovery:complete", callback);
