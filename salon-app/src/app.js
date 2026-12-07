// The Express app (architecture §2–§3). server.js starts it; tests import it directly.
import express from "express";
import helmet from "helmet";
import session from "express-session";
import connectPg from "connect-pg-simple";
import { config } from "./config.js";
import { pool } from "./db/pool.js";
import { ApiError, fail, unauthenticated } from "./lib/errors.js";
import { loadContext } from "./services/context.js";
import authRoutes from "./routes/auth.js";
import dataRoutes from "./routes/data.js";
import { mountWhatsappDoor } from "./routes/whatsapp.js";
import { razorpayWebhook } from "./services/payments.js";
import { noStore, bodyErrors, clearSessionCookie, customerLookupLimit } from "./middleware/security.js";

export function createApp() {
  const app = express();
  if (config.production) app.set("trust proxy", 1);   // Vercel's proxy (audit A3)
  app.disable("x-powered-by");
  app.use(helmet());
  app.use("/api", noStore);   // security review
  mountWhatsappDoor(app);     // Meta webhook: raw body + signature, so BEFORE the Origin check and express.json (WA-1)
  // 019 (PAY-1): Razorpay tells us a link was paid. Raw body + signature, so also before the Origin check and express.json
  app.post("/api/payments/razorpay-webhook", express.raw({ type: "application/json", limit: "100kb" }),
    (req, res, next) => razorpayWebhook(req, res).catch(next));
  // Is the server up and can it reach the database? No sign-in needed; says nothing else (deploy check, PRD §39.10)
  app.get("/api/health", async (req, res) => {
    try { await pool.query("SELECT 1"); res.json({ ok: true }); }
    catch { res.status(503).json({ ok: false }); }
  });

  // Changes must come from our own screens (Origin check) and be JSON (else 415) — architecture §2
  app.use("/api", (req, res, next) => {
    if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
      if (!config.appOrigin.includes(req.get("Origin"))) return next(new ApiError(403, "403", "Request from an unknown origin."));
      const photoUpload = req.method === "POST" && /^\/appointments\/[^/]+\/photos$/.test(req.path);   // PHO-1: raw image body
      if (!req.is("application/json") && !photoUpload) return next(new ApiError(415, "415", "Please send JSON."));
    }
    next();
  });
  app.use(express.json({ limit: "100kb" }));
  app.use(bodyErrors);   // 413 / 400 instead of a logged 500 (security review)

  const PgStore = connectPg(session);
  app.use(session({
    store: new PgStore({ pool, tableName: "session", pruneSessionInterval: false }),
    secret: config.sessionSecret,
    name: "salon.sid",
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: { httpOnly: true, sameSite: "lax", secure: config.production, maxAge: 12 * 60 * 60 * 1000 },
  }));

  // Who is asking — re-read from the database on every request (removed access works at once)
  app.use("/api", async (req, res, next) => {
    try {
      req.ctx = req.session?.userId ? await loadContext(req.session.userId) : null;
      if (req.session?.userId && !req.ctx) return req.session.destroy(() => next(unauthenticated()));
      next();
    } catch (e) { next(e); }
  });

  app.post("/api/auth/logout", clearSessionCookie);   // security review
  app.use("/api/auth", authRoutes);
  app.use("/api", (req, res, next) => (req.ctx ? next() : next(unauthenticated())));   // deny by default
  // M10: a person with a temporary password can only choose their own one (auth routes above) — nothing else
  app.use("/api", (req, res, next) => (req.ctx.mustChangePassword ? next(fail("PASSWORD_CHANGE_REQUIRED")) : next()));
  app.use("/api/customers", customerLookupLimit);   // 30 lookups / 10 min (security review)
  app.use("/api", dataRoutes);
  app.use("/api", (req, res, next) => next(new ApiError(404, "404", "Not found.")));

  // One error shape; database surprises are a logged 500 with no details for the user
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err instanceof ApiError) return res.status(err.status).json({ error: err.name, message: err.message, details: err.details });
    if (err?.type === "entity.parse.failed") return res.status(400).json({ error: "VALIDATION_FAILED", message: "Please send valid JSON." });
    console.error("UNEXPECTED ERROR", err);
    res.status(500).json({ error: "500", message: "Something went wrong. Please try again." });
  });
  return app;
}
