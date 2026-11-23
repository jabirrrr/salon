import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Milestone 1 prototype: no back end yet. Later milestones add a proxy for /api here.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173 },
});
