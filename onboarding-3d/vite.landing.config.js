// The 3D landing page (landing.html, src/landing/) builds on its own into dist-landing/, which becomes a site of its
// own; the onboarding prototype's build (vite.config.js → dist/) is untouched. The page is renamed to index.html after
// the build (package.json "build:landing").
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5200, strictPort: true },
  build: { outDir: "dist-landing", chunkSizeWarningLimit: 1200, rollupOptions: { input: "landing.html" } },
});
