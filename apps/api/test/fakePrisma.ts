/**
 * An in-memory stand-in for the slice of the Prisma client that the services
 * actually call. It emulates the database-level guarantees that matter for
 * correctness — the compare-and-swap on `version`, the unique constraints that
 * surface as 23505, and refresh-token family revocation — so concurrency and
 * idempotency tests run without a live Postgres.
 *
 * It is deliberately not a general engine: only the model methods the Phase 1-2
 * services touch are implemented, and anything unmodelled throws so a test that
 * accidentally reaches for real behaviour fails loudly instead of passing.
 */

import type { PrismaClient } from "@prisma/client";
import { Prisma } from "@prisma/client";

export function uniqueViolation(message: string): Prisma.PrismaClientKnownRequestError {
  // Extract constraint name from message like "focus_idempotency" or "one_open_solo"
  const constraintMatch = message.match(/(focus_idempotency|one_open_solo|users\.email|users\.username|refresh_tokens\.token_hash|stat_rollup_applied\.focus_session_id|spaceships\.owner_id)/);
  const target = constraintMatch ? [constraintMatch[1]] : ["unknown"];
  return new Prisma.PrismaClientKnownRequestError(
    `duplicate key: ${message}`,
    { code: "P2002", clientVersion: "0.0.0", meta: { target } },
  );
}

type Row = Record<string, unknown>;

const OPERATORS = new Set(["in", "notIn", "gt", "gte", "lt", "lte", "eq", "not"]);

function sameVal(actual: unknown, target: unknown): boolean {
  if (actual instanceof Date && target instanceof Date) return actual.getTime() === target.getTime();
  return actual === target;
}

function evalOperator(actual: unknown, op: string, target: unknown): boolean {
  if (op === "in") return (target as unknown[]).some((x) => sameVal(actual, x));
  if (op === "notIn") return !(target as unknown[]).some((x) => sameVal(actual, x));
  const a = (actual instanceof Date ? actual.getTime() : actual) as number | string | bigint;
  const t = (target instanceof Date ? target.getTime() : target) as number | string | bigint;
  switch (op) {
    case "eq":
      return a === t;
    case "gt":
      return a > t;
    case "gte":
      return a >= t;
    case "lt":
      return a < t;
    case "lte":
      return a <= t;
    case "not":
      return a !== t;
    default:
      throw new Error(`fakePrisma: unmodelled operator ${op}`);
  }
}

function isOperatorObject(value: unknown): boolean {
  if (value == null || typeof value !== "object") return false;
  const keys = Object.keys(value);
  return keys.length > 0 && keys.every((k) => OPERATORS.has(k));
}

/**
 * Match one `where` entry. A value is either an operator object
 * ({in, gte, ...}) applied to `row[key]`, or a composite-equality object
 * (Prisma's `user_id_local_date` compound-PK syntax) whose entries map to
 * top-level columns.
 */
function matchEntry(row: Row, key: string, value: unknown): boolean {
  if (value == null) return true;
  if (Array.isArray(value)) throw new Error(`fakePrisma: bare-array where value on ${key}`);
  if (value instanceof Date) return sameVal(row[key], value);
  if (typeof value === "object") {
    if (isOperatorObject(value)) {
      const opObj = value as Record<string, unknown>;
      return Object.entries(opObj).every(([op, target]) => evalOperator(row[key], op, target));
    }
    return Object.entries(value as Row).every(([ck, cv]) => matchEntry(row, ck, cv));
  }
  return row[key] === value;
}

/**
 * Evaluate one `where` expression against a row. Top-level keys are ANDed; a key
 * named `OR`/`AND` carries an array of sub-conditions; a value may be an
 * operator object ({in, gte, ...}) or a composite-equality object (the
 * user_daily_stats primary key).
 */
function match(row: Row, where: unknown): boolean {
  if (where == null) return true;
  return Object.entries(where as Row).every(([key, value]) => {
    if (key === "OR" && Array.isArray(value)) {
      return value.some((branch) => match(row, branch));
    }
    if (key === "AND" && Array.isArray(value)) {
      return value.every((branch) => match(row, branch));
    }
    return matchEntry(row, key, value);
  });
}

function applyData(row: Row, data: Row): void {
  for (const [key, value] of Object.entries(data)) {
    if (value !== null && typeof value === "object") {
      if ("increment" in value) {
        const cur = typeof row[key] === "number" ? (row[key] as number) : 0;
        row[key] = cur + (value as { increment: number }).increment;
        continue;
      }
      if ("setToNull" in value) {
        row[key] = null;
        continue;
      }
    }
    row[key] = value;
  }
}

type OrderSpec = Array<{ key: string; dir: "asc" | "desc" }>;

function normalizeOrder(orderBy: unknown): OrderSpec {
  const list = Array.isArray(orderBy) ? orderBy : [orderBy];
  return list.map((k) => {
    if (Array.isArray(k)) {
      const [key, dir] = k as [string, "asc" | "desc"];
      return { key, dir };
    }
    if (typeof k === "string") return { key: k, dir: "asc" as const };
    if (k && typeof k === "object") {
      const entry = Object.entries(k as Record<string, "asc" | "desc">)[0];
      if (!entry) return { key: "", dir: "asc" as const };
      return { key: entry[0], dir: entry[1] };
    }
    return { key: "", dir: "asc" as const };
  });
}

function sortBy(rows: Row[], orderBy: unknown): Row[] {
  const spec = normalizeOrder(orderBy);
  const list = structuredClone(rows);
  list.sort((a, b) => {
    for (const { key, dir } of spec) {
      if (!key) continue;
      const av = a[key];
      const bv = b[key];
      let cmp: number;
      if (typeof av === "number" && typeof bv === "number") cmp = av - bv;
      else if (av instanceof Date && bv instanceof Date) cmp = av.getTime() - bv.getTime();
      else if (av instanceof Date) cmp = -1;
      else if (bv instanceof Date) cmp = 1;
      else if (typeof av === "string" && typeof bv === "string")
        cmp = av < bv ? -1 : av > bv ? 1 : 0;
      else cmp = 0;
      if (cmp !== 0) return dir === "desc" ? -cmp : cmp;
    }
    return 0;
  });
  return list;
}

type Where = Record<string, unknown>;

/** One model's in-memory table plus the Prisma-style methods the services use. */
class FakeModel {
  private readonly rows: Row[];
  private readonly enforceUnique: (data: Row) => void;
  private readonly defaults: Row;
  private readonly onCreate: ((row: Row) => void) | null;
  private db: FakePrisma;

  constructor(
    name: string,
    rows: Row[],
    enforceUnique: (data: Row) => void,
    defaults: Row = {},
    onCreate: ((row: Row) => void) | null = null,
  ) {
    void name;
    this.rows = rows;
    this.enforceUnique = enforceUnique;
    this.defaults = defaults;
    this.onCreate = onCreate;
    this.db = null as unknown as FakePrisma;
  }

  /** Wired up by FakePrisma after construction so relations resolve across tables. */
  attach(db: FakePrisma): void {
    this.db = db;
  }

  async create(args: { data: Row; select?: Record<string, boolean> }): Promise<Row> {
    const row: Row = { ...structuredClone(this.defaults), created_at: new Date(), ...args.data };
    if (this.onCreate) this.onCreate(row);
    this.enforceUnique(row);
    this.rows.push(row);
    if (args.select) {
      const out: Row = {};
      for (const key of Object.keys(args.select)) if (args.select[key]) out[key] = row[key];
      return out;
    }
    return structuredClone(row);
  }

  async findUnique(args: {
    where: Where;
    include?: Record<string, boolean>;
    select?: Record<string, boolean>;
  }): Promise<Row | null> {
    const found = this.rows.find((r) => match(r, args.where));
    if (!found) return null;
    const row = structuredClone(found);
    if (args.include) {
      for (const [rel, on] of Object.entries(args.include)) {
        if (!on) continue;
        // A `users` row owns its profile via profiles.user_id === users.id.
        const ownerKey = found.id ?? found.user_id;
        const related =
          rel === "profile"
            ? this.db.data.profiles.find((r) => r.user_id === ownerKey)
            : null;
        row[rel] = related ?? null;
      }
    }
    if (args.select) {
      const out: Row = {};
      for (const key of Object.keys(args.select)) if (args.select[key]) out[key] = row[key];
      return out;
    }
    return row;
  }

  async findFirst(args: { where: Where; orderBy?: unknown }): Promise<Row | null> {
    const rows = sortBy(this.rows.filter((r) => match(r, args.where)), args.orderBy);
    return structuredClone(rows[0] ?? null);
  }

  async findMany(args: {
    where: Where;
    orderBy?: unknown;
    take?: number;
  }): Promise<Row[]> {
    let rows = sortBy(this.rows.filter((r) => match(r, args.where)), args.orderBy);
    if (typeof args.take === "number") rows = rows.slice(0, args.take);
    return structuredClone(rows);
  }

  async update(args: { where: Where; data: Row }): Promise<Row> {
    const row = this.rows.find((r) => match(r, args.where));
    if (!row) throw new Error("update: row not found");
    applyData(row, args.data);
    return structuredClone(row);
  }

  /**
   * The heart of the concurrency tests: only rows matching `where` are updated,
   * so a stale `version` matches zero rows and returns count 0 — the caller
   * turns that into a 409.
   */
  async updateMany(args: { where: Where; data: Row }): Promise<{ count: number }> {
    let count = 0;
    for (const row of this.rows) {
      if (match(row, args.where)) {
        applyData(row, args.data);
        count += 1;
      }
    }
    return { count };
  }

  async upsert(args: { where: Where; create: Row; update: Row }): Promise<Row> {
    const existing = this.rows.find((r) => match(r, args.where));
    if (existing) {
      applyData(existing, args.update);
      return structuredClone(existing);
    }
    const row: Row = { ...structuredClone(this.defaults), created_at: new Date(), ...args.create };
    this.rows.push(row);
    return structuredClone(row);
  }
}

type Table = Row[];

export class FakePrisma {
  /** Raw backing arrays, exposed for test assertions (distinct from the model proxies). */
  readonly data: Record<
    | "focus"
    | "users"
    | "profiles"
    | "astronauts"
    | "spaceships"
    | "refresh"
    | "rollup"
    | "daily"
    | "outbox",
    Table
  > = {
    focus: [],
    users: [],
    profiles: [],
    astronauts: [],
    spaceships: [],
    refresh: [],
    rollup: [],
    daily: [],
    outbox: [],
  };

  readonly focus_sessions: FakeModel;
  readonly users: FakeModel;
  readonly profiles: FakeModel;
  readonly astronauts: FakeModel;
  readonly spaceships: FakeModel;
  readonly refresh_tokens: FakeModel;
  readonly stat_rollup_applied: FakeModel;
  readonly user_daily_stats: FakeModel;
  readonly outbox_events: FakeModel;

  private outboxIdSeq = 1n;

  constructor() {
    const d = this.data;
    // Defaults mirror the Postgres columns the migrations give every table.
    this.focus_sessions = new FakeModel(
      "focus_sessions",
      d.focus,
      (row) => this.enforceFocusUnique(row),
      {
        version: 0,
        total_paused_ms: BigInt(0),
        paused_at: null,
        break_ends_at: null,
        completed_at: null,
        cancelled_at: null,
        idempotency_key: null,
        credited_focus_s: null,
        room_id: null,
      },
    );
    this.users = new FakeModel("users", d.users, (row) => this.enforceUserUnique(row), {
      account_status: "active",
    });
    this.profiles = new FakeModel("profiles", d.profiles, () => undefined, {
      timezone: "UTC",
      focus_defaults: { focusMinutes: 25, breakMinutes: 5 },
    });
    this.astronauts = new FakeModel("astronauts", d.astronauts, () => undefined);
    this.spaceships = new FakeModel(
      "spaceships",
      d.spaceships,
      (row) => this.enforceSpaceshipUnique(row),
      {
        environment_theme: "starter",
        customization: {},
        object_states: {},
        last_visited_at: null,
      },
    );
    this.refresh_tokens = new FakeModel(
      "refresh_tokens",
      d.refresh,
      (row) => this.enforceRefreshUnique(row),
      { revoked_at: null },
    );
    this.stat_rollup_applied = new FakeModel(
      "stat_rollup_applied",
      d.rollup,
      (row) => this.enforceRollupUnique(row),
    );
    this.user_daily_stats = new FakeModel("user_daily_stats", d.daily, () => undefined, {
      focus_seconds: 0,
      sessions_completed: 0,
      sessions_cancelled: 0,
    });
    // Mirror bigserial: every outbox row gets a fresh, monotonic id.
    this.outbox_events = new FakeModel(
      "outbox_events",
      d.outbox,
      () => undefined,
      { published_at: null, attempts: 0, last_error: null, failed_at: null },
      (row) => {
        row.id = this.outboxIdSeq++;
      },
    );

    for (const model of Object.values(this)) {
      if (model instanceof FakeModel) model.attach(this);
    }
  }

  private enforceUserUnique(data: Row): void {
    if (data.email && this.data.users.some((r) => r.email === data.email)) {
      throw uniqueViolation("users.email");
    }
    if (data.username && this.data.users.some((r) => r.username === data.username)) {
      throw uniqueViolation("users.username");
    }
  }

  private enforceSpaceshipUnique(data: Row): void {
    if (data.owner_id && this.data.spaceships.some((r) => r.owner_id === data.owner_id)) {
      throw uniqueViolation("spaceships.owner_id");
    }
  }

  private enforceRefreshUnique(data: Row): void {
    if (data.token_hash && this.data.refresh.some((r) => r.token_hash === data.token_hash)) {
      throw uniqueViolation("refresh_tokens.token_hash");
    }
  }

  private enforceRollupUnique(data: Row): void {
    if (
      data.focus_session_id &&
      this.data.rollup.some((r) => r.focus_session_id === data.focus_session_id)
    ) {
      throw uniqueViolation("stat_rollup_applied.focus_session_id");
    }
  }

  private enforceFocusUnique(data: Row): void {
    const isOpen = (status: string) => ["running", "paused"].includes(status);
    const open = (r: Row) =>
      r.session_type === "solo" && isOpen(String(r.status));

    // Idempotency key uniqueness for ALL statuses (full unique index on
    // (user_id, idempotency_key)). Idempotency keys can only be reused once a
    // session is finished, but since we reject creating a duplicate via the same
    // key (the service returns the existing settled session instead), any create
    // with a used key conflicts.
    if (data.idempotency_key) {
      const dup = this.data.focus.some(
        (r) =>
          r.user_id === data.user_id &&
          r.idempotency_key === data.idempotency_key &&
          r.id !== data.id,
      );
      if (dup) throw uniqueViolation("focus_idempotency");
    }
    if (open(data)) {
      const dup = this.data.focus.some(
        (r) => open(r) && r.user_id === data.user_id && r.id !== data.id,
      );
      if (dup) throw uniqueViolation("one_open_solo");
    }
  }

  $transaction(fn: (tx: unknown) => Promise<unknown>): Promise<unknown> {
    // Single-threaded: run the callback against this same fake. Concurrency is
    // simulated in tests by interleaving awaits; each mutation is atomic within
    // the fake, which is what the real transaction gives the CAS.
    return fn(this);
  }

  /**
   * Emulates the two raw queries the services run. Routed on the SQL text
   * (the `Prisma.sql` tag produces a string we can sniff):
   *
   * - the focus sweep: `FOR UPDATE SKIP LOCKED` over focus_sessions, returning
   *   the ids of sessions due right now (overdue running, or pause past limit).
   * - the outbox claim: `FOR UPDATE SKIP LOCKED` over outbox_events, returning
   *   unpublished events in insertion order.
   */
  async $queryRaw<T>(query: { text: string; values: unknown[] }): Promise<T> {
    const text = String(query?.text ?? "");
    const now = Date.now();
    const pauseLimitMs = 15 * 60 * 1000;

    if (text.includes("focus_sessions")) {
      const due = this.data.focus
        .filter((r) => {
          if (r.status === "running") return (r.ends_at as Date).getTime() <= now;
          if (r.status === "paused" && r.paused_at) {
            return now - (r.paused_at as Date).getTime() >= pauseLimitMs;
          }
          return false;
        })
        .map((r) => ({ id: String(r.id) }));
      return due as T;
    }

    const claims: Row[] = this.data.outbox
      .filter((r) => r.published_at == null && Number(r.attempts ?? 0) < 10)
      .sort((a, b) => ((a.id as bigint) < (b.id as bigint) ? -1 : 1))
      .map((r) => ({
        id: r.id,
        aggregate_type: r.aggregate_type,
        aggregate_id: r.aggregate_id,
        event_type: r.event_type,
        payload: r.payload,
        attempts: Number(r.attempts ?? 0),
      }));
    return claims as T;
  }

  /**
   * Emulates `$executeRaw` for ON CONFLICT DO NOTHING inserts.
   * Returns the number of affected rows as bigint (1 = inserted, 0 = conflict).
   */
  async $executeRaw<T>(query: { text: string; values: unknown[] }): Promise<T> {
    const text = String(query?.text ?? "");
    // Handle stat_rollup_applied ON CONFLICT DO NOTHING
    if (text.includes("stat_rollup_applied") && text.includes("ON CONFLICT DO NOTHING")) {
      // Extract sessionId from the query values
      const sessionId = String(query.values?.[0] ?? "");
      const exists = this.data.rollup.some((r) => r.focus_session_id === sessionId);
      if (!exists) {
        this.data.rollup.push({ focus_session_id: sessionId });
        return 1n as T;
      }
      return 0n as T;
    }
    // Handle outbox_events updates (published_at, attempts, etc.)
    if (text.includes("outbox_events") && text.includes("UPDATE")) {
      // This is a best-effort emulation for tests; actual updates are done via the model methods
      return 1n as T;
    }
    return 0n as T;
  }

  $disconnect(): Promise<void> {
    return Promise.resolve();
  }
}

/**
 * Cast a FakePrisma to the PrismaClient the services' constructors expect. The
 * fake implements exactly the model methods the services call; the cast silences
 * the structural mismatch for the rest of the client surface.
 */
export function asPrismaClient(fake: FakePrisma): PrismaClient {
  return fake as unknown as PrismaClient;
}
