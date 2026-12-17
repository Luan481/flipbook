import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const apiTarget = process.env.API_TARGET || "http://localhost:8000";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    fs: { allow: [".", "../shared"] },
    proxy: { "/api": { target: apiTarget, changeOrigin: true } },
    watch: { usePolling: Boolean(process.env.API_TARGET) },
  },
});
