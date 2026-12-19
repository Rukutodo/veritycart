import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 7001,
    strictPort: true,
    host: "127.0.0.1",
    // The UI calls /api/*; the backend serves the same routes without the prefix.
    proxy: { "/api": { target: "http://127.0.0.1:7000", changeOrigin: true, rewrite: (p) => p.replace(/^\/api/, "") } },
  },
  preview: { port: 7001, strictPort: true },
});
