// Settings come only from the environment (.env locally). No secret is ever written in code.
import "dotenv/config";

const required = (name) => {
  const v = process.env[name];
  if (!v) throw new Error(`Missing setting ${name}. Copy .env.example to .env and fill it in.`);
  return v;
};

export const config = {
  isTest: process.env.NODE_ENV === "test",
  databaseUrl: process.env.NODE_ENV === "test" ? required("TEST_DATABASE_URL") : required("DATABASE_URL"),
  sessionSecret: process.env.SESSION_SECRET || (process.env.NODE_ENV === "test" ? "test-only-session-secret-0123456789" : required("SESSION_SECRET")),
  appOrigin: (process.env.APP_ORIGIN || "http://localhost:5173").split(",").map((s) => s.trim()),
  port: Number(process.env.PORT || 3000),
  appClock: process.env.APP_CLOCK || null,
  production: process.env.NODE_ENV === "production",
};
