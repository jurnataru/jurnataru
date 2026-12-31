// What the interface may ask of the main process. The preload script exposes only these channels, so code
// running in the window cannot reach any other IPC channel.

export const REQUESTS = [
  "projects:getAll",
  "projects:getAllIncludingArchived",
  "projects:create",
  "projects:update",
  "projects:archive",
  "sessions:getByProject",
  "sessions:getByDateRange",
  "sessions:getByDateRangeActiveOnly",
  "sessions:getOpen",
  "sessions:start",
  "sessions:stop",
  "sessions:splitAtMidnight",
  "sessions:addManual",
  "sessions:update",
  "sessions:delete",
  "settings:getAll",
  "settings:update",
  "app:getVersion",
  "app:getThirdPartyLicences",
  "app:checkUpdateNotification",
  "open-help",
  "open-license",
] as const;

// Messages the main process sends to the window.
export const NOTIFICATIONS = ["recovery:complete"] as const;

export type Request = (typeof REQUESTS)[number];
export type Notification = (typeof NOTIFICATIONS)[number];

export interface Bridge {
  request(channel: Request, ...args: unknown[]): Promise<unknown>;
  // Returns the function that stops listening.
  listen(channel: Notification, callback: () => void): () => void;
}
