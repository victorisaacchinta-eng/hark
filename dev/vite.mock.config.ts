import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

// Same app, with src/data.ts swapped for an in-memory mock. For looking at screens offline.
export default defineConfig({
  root: fileURLToPath(new URL("..", import.meta.url)),
  plugins: [react()],
  resolve: {
    alias: [{ find: /^\.\.?\/data$/, replacement: fileURLToPath(new URL("./mock-data.ts", import.meta.url)) }],
  },
});
