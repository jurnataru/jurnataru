// The object electron/preload.ts puts on the window.
interface Window {
  jurnataru: import("../electron/bridge").Bridge;
}
