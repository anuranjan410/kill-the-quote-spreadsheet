import postgres from "postgres";
import { buildEvent } from "../ledger/hash";
import type { LedgerEvent, LedgerEventInput, Store, StoredFile } from "./types";

type Sql = ReturnType<typeof postgres>;

/** Production store on Postgres (Neon). Tables are created on first use. */
export class PostgresStore implements Store {
  private sql: Sql;
  private ready: Promise<void> | null = null;

  constructor(url: string) {
    this.sql = postgres(url, { ssl: "require", max: 5, idle_timeout: 20, prepare: false });
  }

  private init() {
    if (!this.ready) {
      this.ready = (async () => {
        await this.sql`create table if not exists kv (key text primary key, value jsonb not null, updated_at timestamptz not null default now())`;
        await this.sql`create table if not exists files (id text primary key, bytes bytea not null, mime text not null)`;
        await this.sql`create table if not exists ledger (seq integer primary key, at text not null, event jsonb not null)`;
      })().catch((e) => {
        this.ready = null; // a failed connection must not break the store until restart
        throw e;
      });
    }
    return this.ready;
  }

  async getJSON<T>(key: string) {
    await this.init();
    const rows = await this.sql`select value from kv where key = ${key}`;
    return rows.length ? (rows[0].value as T) : null;
  }
  async putJSON<T>(key: string, value: T) {
    await this.init();
    await this.sql`insert into kv (key, value) values (${key}, ${this.sql.json(value as never)})
      on conflict (key) do update set value = excluded.value, updated_at = now()`;
  }
  async update<T>(key: string, fn: (c: T | null) => T) {
    await this.init();
    return (await this.sql.begin(async (tx) => {
      await tx`insert into kv (key, value) values (${key}, 'null'::jsonb) on conflict do nothing`;
      const rows = await tx`select value from kv where key = ${key} for update`;
      const next = fn((rows[0]?.value ?? null) as T | null);
      await tx`update kv set value = ${tx.json(next as never)}, updated_at = now() where key = ${key}`;
      return next;
    })) as T;
  }
  async listKeys(prefix: string) {
    await this.init();
    const rows = await this.sql`select key from kv where key like ${prefix + "%"}`;
    return rows.map((r) => r.key as string);
  }
  async deletePrefix(prefix: string) {
    await this.init();
    await this.sql`delete from kv where key like ${prefix + "%"}`;
  }
  async putFile(id: string, bytes: Buffer, mime: string) {
    await this.init();
    await this.sql`insert into files (id, bytes, mime) values (${id}, ${bytes}, ${mime})
      on conflict (id) do update set bytes = excluded.bytes, mime = excluded.mime`;
  }
  async getFile(id: string): Promise<StoredFile | null> {
    await this.init();
    const rows = await this.sql`select bytes, mime from files where id = ${id}`;
    return rows.length ? { bytes: Buffer.from(rows[0].bytes as Uint8Array), mime: rows[0].mime as string } : null;
  }
  async appendEvent(e: LedgerEventInput) {
    await this.init();
    return (await this.sql.begin(async (tx) => {
      await tx`lock table ledger in exclusive mode`;
      const last = await tx`select event from ledger order by seq desc limit 1`;
      const ev = buildEvent(last[0]?.event as LedgerEvent | undefined, e);
      await tx`insert into ledger (seq, at, event) values (${ev.seq}, ${ev.at}, ${tx.json(ev as never)})`;
      return ev;
    })) as LedgerEvent;
  }
  async listEvents() {
    await this.init();
    const rows = await this.sql`select event from ledger order by seq asc`;
    return rows.map((r) => r.event as LedgerEvent);
  }
  async resetLedger() {
    await this.init();
    await this.sql.begin(async (tx) => {
      await tx`create table if not exists ledger_archive (id bigserial primary key, archived_at text not null, seq integer not null, at text not null, event jsonb not null)`;
      await tx`insert into ledger_archive (archived_at, seq, at, event) select ${new Date().toISOString()}, seq, at, event from ledger order by seq`;
      await tx`delete from ledger`;
    });
  }
  async listArchivedEvents() {
    await this.init();
    await this.sql`create table if not exists ledger_archive (id bigserial primary key, archived_at text not null, seq integer not null, at text not null, event jsonb not null)`;
    const rows = await this.sql`select event from ledger_archive order by id asc`;
    return rows.map((r) => r.event as LedgerEvent);
  }
}
