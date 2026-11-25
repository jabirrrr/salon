// Vercel entry (D15, PRD §39.10): the same Express app, handed to Vercel instead of started with listen().
// Every /api/* request is sent here by vercel.json. The laptop still uses src/server.js.
// Set NODEJS_HELPERS=0 in Vercel so the raw request body reaches the WhatsApp signature checks untouched.
import { createApp } from "../src/app.js";

export default createApp();
