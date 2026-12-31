import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import electron from "vite-plugin-electron/simple";
import { thirdPartyLicences } from "./scripts/thirdPartyLicences.ts";

// One build for the interface (dist/) and, through vite-plugin-electron, the main process and preload script
// (dist-electron/). `npm run dev` serves the interface and starts Electron.
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    thirdPartyLicences(),
    electron({
      main: {
        entry: "electron/main.ts",
        // A native module: loaded from node_modules at run time, not bundled.
        vite: { build: { rollupOptions: { external: ["better-sqlite3"] } } },
      },
      preload: { input: "electron/preload.ts" },
    }),
  ],
});
