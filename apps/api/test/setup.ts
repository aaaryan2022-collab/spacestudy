// Runs before every test file. The service modules import lib/env (which throws
// on missing secrets) at module scope, so the in-memory service tests below need
// a parseable environment even though they never open a real database connection.
// A real DATABASE_URL, if present, is left untouched so DB-gated tests can use it.
function set(key: string, value: string): void {
  if (process.env[key] === undefined) process.env[key] = value;
}

set("DATABASE_URL", "postgresql://spacestudy:spacestudy@127.0.0.1:54322/spacestudy_test");
set("ACCESS_TOKEN_SECRET", "test-access-secret-0000000000");
set("REFRESH_TOKEN_SECRET", "test-refresh-secret-0000000000");
set("NODE_ENV", "test");
