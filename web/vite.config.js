import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// In Docker the API is reached as http://api:8000; running locally, as localhost.
const apiTarget = process.env.API_TARGET || "http://localhost:8000";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { "/api": { target: apiTarget, changeOrigin: true } },
    // Bind mounts on Windows/macOS do not always deliver file events.
    watch: { usePolling: Boolean(process.env.API_TARGET) },
  },
});
