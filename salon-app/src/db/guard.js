// The seed and reset may only touch these databases (exact names, M2 issue I4).
// Parallel work sessions each get their own test database: salon_test_<session>, e.g. salon_test_backend.
export const ALLOWED_DATABASES = ["salon_dev", "salon_test", "salon_demo"];
const SESSION_TEST_DB = /^salon_test_[a-z]{2,20}$/;

export const isAllowed = (db) => ALLOWED_DATABASES.includes(db) || SESSION_TEST_DB.test(db);

export async function assertAllowedDatabase(client, { demoConfirmed = false } = {}) {
  const { rows } = await client.query("SELECT current_database() AS db");
  const db = rows[0].db;
  if (!isAllowed(db)) throw new Error(`Refusing to touch database "${db}" (allowed: ${ALLOWED_DATABASES.join(", ")}, salon_test_<name>)`);
  if (db === "salon_demo" && !demoConfirmed) throw new Error('Database "salon_demo" needs --confirm-demo');
  return db;
}
