/**
 * Minimal in-memory stand-in for the Supabase client, implementing only the query shapes the
 * SyncEngine uses, plus the server semantics that matter for sync:
 *  - version guard (UPDATE must be old.version + 1, else VERSION_CONFLICT)
 *  - server-assigned updated_at
 *  - unique (user_id, year, month) on financial_periods -> 23505
 * It is a test double, not a Postgres emulator. RLS is verified separately in supabase/tests/rls.test.sql.
 */
type Row = Record<string, unknown> & { id: string };
type Err = { code?: string; message: string; details?: string };
type Result = { data: unknown; error: Err | null };

export class FakeServer {
  tables = new Map<string, Map<string, Row>>();
  clock = Date.parse('2026-12-02T00:00:00Z');
  offline = false;
  /** Simulate "write committed but response lost" for the next N writes. */
  dropResponses = 0;
  uploads: string[] = [];

  t(name: string): Map<string, Row> {
    let m = this.tables.get(name);
    if (!m) {
      m = new Map();
      this.tables.set(name, m);
    }
    return m;
  }

  tick(): string {
    this.clock += 1000;
    return new Date(this.clock).toISOString();
  }

  write(table: string, incoming: Row): Result {
    if (this.offline) return { data: null, error: { message: 'Failed to fetch' } };
    const m = this.t(table);
    const old = m.get(incoming.id);
    if (table === 'financial_periods' && !incoming.deleted_at) {
      for (const r of m.values()) {
        if (r.id !== incoming.id && !r.deleted_at && r.user_id === incoming.user_id && r.year === incoming.year && r.month === incoming.month) {
          return { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint "financial_periods_user_month_uq"' } };
        }
      }
    }
    let row: Row;
    if (!old) {
      row = { ...incoming, version: Math.max(1, Number(incoming.version) || 1), created_at: incoming.created_at ?? new Date(this.clock).toISOString(), updated_at: this.tick() };
    } else {
      if (Number(incoming.version) !== Number(old.version) + 1) {
        return { data: null, error: { code: 'P0001', message: 'VERSION_CONFLICT', details: `server=${String(old.version)} incoming=${String(incoming.version)}` } };
      }
      row = { ...old, ...incoming, created_at: old.created_at, updated_at: this.tick() };
    }
    m.set(row.id, row);
    if (this.dropResponses > 0) {
      this.dropResponses--;
      return { data: null, error: { message: 'network timeout' } };
    }
    return { data: { ...row }, error: null };
  }

  /** Simulates another device editing a row directly on the server. */
  remoteEdit(table: string, id: string, patch: Record<string, unknown>): Row {
    const old = this.t(table).get(id);
    if (!old) throw new Error(`no row ${id}`);
    const res = this.write(table, { ...old, ...patch, version: Number(old.version) + 1 });
    return res.data as Row;
  }

  client() {
    return {
      from: (table: string) => new Query(this, table),
      storage: {
        from: (bucket: string) => ({
          upload: (path: string) => {
            if (this.offline) return Promise.resolve({ data: null, error: { message: 'offline' } });
            this.uploads.push(`${bucket}/${path}`);
            return Promise.resolve({ data: { path }, error: null });
          },
        }),
      },
    };
  }
}

class Query implements PromiseLike<Result> {
  private filters: ((r: Row) => boolean)[] = [];
  private op: 'select' | 'upsert' | 'update' = 'select';
  private payload: Record<string, unknown> | null = null;
  private rangeFrom = 0;
  private rangeTo = Infinity;

  constructor(private server: FakeServer, private table: string) {}

  select() { return this; }
  upsert(row: Row) { this.op = 'upsert'; this.payload = row; return this; }
  update(patch: Record<string, unknown>) { this.op = 'update'; this.payload = patch; return this; }
  eq(col: string, v: unknown) { this.filters.push((r) => r[col] === v); return this; }
  is(col: string, v: unknown) { this.filters.push((r) => (r[col] ?? null) === v); return this; }
  gt(col: string, v: string) { this.filters.push((r) => String(r[col]) > v); return this; }
  order() { return this; }
  range(a: number, b: number) { this.rangeFrom = a; this.rangeTo = b; return this; }

  private run(): Result {
    const s = this.server;
    if (s.offline) return { data: null, error: { message: 'Failed to fetch' } };
    if (this.op === 'upsert') return s.write(this.table, this.payload as Row);
    const rows = [...s.t(this.table).values()].filter((r) => this.filters.every((f) => f(r)));
    if (this.op === 'update') {
      const target = rows[0];
      if (!target) return { data: null, error: { message: 'not found' } };
      return s.write(this.table, { ...target, ...this.payload } as Row);
    }
    rows.sort((a, b) => String(a.updated_at).localeCompare(String(b.updated_at)));
    return { data: rows.slice(this.rangeFrom, this.rangeTo + 1).map((r) => ({ ...r })), error: null };
  }

  single(): Promise<Result> {
    const r = this.run();
    if (r.error) return Promise.resolve(r);
    return Promise.resolve({ data: Array.isArray(r.data) ? (r.data[0] ?? null) : r.data, error: null });
  }

  maybeSingle(): Promise<Result> {
    return this.single();
  }

  then<A = Result, B = never>(ok?: ((v: Result) => A | PromiseLike<A>) | null, fail?: ((e: unknown) => B | PromiseLike<B>) | null): PromiseLike<A | B> {
    return Promise.resolve(this.run()).then(ok, fail);
  }
}
