import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Port 5200 (the app uses 5173, the other prototypes 5180 and 5190, the welcome page 4500).
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5200, strictPort: true },
  build: { chunkSizeWarningLimit: 1200 },
});
