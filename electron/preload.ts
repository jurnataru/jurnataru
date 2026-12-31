import { contextBridge, ipcRenderer } from "electron";
import { NOTIFICATIONS, REQUESTS, type Bridge } from "./bridge";

const requests = new Set<string>(REQUESTS);
const notifications = new Set<string>(NOTIFICATIONS);

const bridge: Bridge = {
  request(channel, ...args) {
    if (!requests.has(channel)) {
      return Promise.reject(new Error(`Unknown request: ${channel}`));
    }
    return ipcRenderer.invoke(channel, ...args);
  },
  listen(channel, callback) {
    if (!notifications.has(channel)) {
      throw new Error(`Unknown notification: ${channel}`);
    }
    // The IPC event itself stays in the preload: the window only learns that it happened.
    const handler = () => callback();
    ipcRenderer.on(channel, handler);
    return () => {
      ipcRenderer.removeListener(channel, handler);
    };
  },
};

contextBridge.exposeInMainWorld("jurnataru", bridge);
