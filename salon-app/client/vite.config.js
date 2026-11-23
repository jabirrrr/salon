import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// The screens run on http://localhost:5173 (the server's allowed Origin). Calls to /api go to the
// Express server on http://localhost:3000; the browser keeps the Origin header, so the server's
// Origin check still sees http://localhost:5173.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: true,
    // SALON_API_URL lets a second server (another port) be used when 3000 is busy.
    proxy: { "/api": { target: process.env.SALON_API_URL || "http://localhost:3000", changeOrigin: false } },
  },
});
