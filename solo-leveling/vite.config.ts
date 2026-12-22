import { defineConfig } from "vite";
import { resolve } from "node:path";

export default defineConfig({
  server: { host: true, open: "/web/" },
  build: {
    rollupOptions: {
      input: {
        board: resolve(__dirname, "web/index.html"),
        stats: resolve(__dirname, "web/stats.html"),
        wheel: resolve(__dirname, "web/wheel.html"),
        lab: resolve(__dirname, "web/lab.html"),
      },
    },
  },
  test: { globals: true, environment: "node" },
});
