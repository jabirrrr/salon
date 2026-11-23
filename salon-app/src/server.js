// Starts the API server (development: http://localhost:3000; the Vite screens forward /api here).
import { createApp } from "./app.js";
import { config } from "./config.js";

createApp().listen(config.port, () => {
  console.log(`Salon API on http://localhost:${config.port}${config.appClock ? ` (demo clock ${config.appClock})` : ""}`);
});
