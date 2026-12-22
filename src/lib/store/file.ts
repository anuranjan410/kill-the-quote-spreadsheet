import { promises as fs } from "node:fs";
import path from "node:path";
import { buildEvent } from "../ledger/hash";
import type { LedgerEvent, LedgerEventInput, Store, StoredFile } from "./types";

/** Local-dev store: JSON files under a directory. Serialises writes with an in-process lock. */
export class FileStore implements Store {
  private chain: Promise<unknown> = Promise.resolve();
  constructor(private root: string) {}

  private lock<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.chain.then(fn, fn);
    this.chain = run.catch(() => undefined);
    return run;
  }
  private kvPath(key: string) {
    return path.join(this.root, "kv", encodeURIComponent(key) + ".json");
  }
  private async readJSON<T>(p: string): Promise<T | null> {
    try {
      return JSON.parse(await fs.readFile(p, "utf8")) as T;
    } catch {
      return null;
    }
  }
  private async writeJSON(p: string, v: unknown) {
    await fs.mkdir(path.dirname(p), { recursive: true });
    const tmp = p + "." + process.pid + "." + Math.random().toString(36).slice(2) + ".tmp";
    await fs.writeFile(tmp, JSON.stringify(v));
    // Windows refuses to rename over a file another handle is reading; retry briefly, then fall back.
    for (let i = 0; i < 8; i++) {
      try {
        await fs.rename(tmp, p);
        return;
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== "EPERM" && (e as NodeJS.ErrnoException).code !== "EBUSY") throw e;
        await new Promise((r) => setTimeout(r, 25 * (i + 1)));
      }
    }
    await fs.writeFile(p, JSON.stringify(v));
    await fs.rm(tmp, { force: true });
  }

  getJSON<T>(key: string) {
    return this.readJSON<T>(this.kvPath(key));
  }
  putJSON<T>(key: string, value: T) {
    return this.lock(() => this.writeJSON(this.kvPath(key), value));
  }
  update<T>(key: string, fn: (c: T | null) => T) {
    return this.lock(async () => {
      const next = fn(await this.readJSON<T>(this.kvPath(key)));
      await this.writeJSON(this.kvPath(key), next);
      return next;
    });
  }
  async listKeys(prefix: string) {
    try {
      const names = await fs.readdir(path.join(this.root, "kv"));
      return names
        .filter((n) => n.endsWith(".json"))
        .map((n) => decodeURIComponent(n.slice(0, -5)))
        .filter((k) => k.startsWith(prefix));
    } catch {
      return [];
    }
  }
  deletePrefix(prefix: string) {
    return this.lock(async () => {
      for (const k of await this.listKeys(prefix)) await fs.rm(this.kvPath(k), { force: true });
    });
  }
  async putFile(id: string, bytes: Buffer, mime: string) {
    const p = path.join(this.root, "files", encodeURIComponent(id));
    await fs.mkdir(path.dirname(p), { recursive: true });
    await fs.writeFile(p, bytes);
    await fs.writeFile(p + ".mime", mime);
  }
  async getFile(id: string): Promise<StoredFile | null> {
    const p = path.join(this.root, "files", encodeURIComponent(id));
    try {
      return { bytes: await fs.readFile(p), mime: await fs.readFile(p + ".mime", "utf8") };
    } catch {
      return null;
    }
  }
  private ledgerPath() {
    return path.join(this.root, "ledger.json");
  }
  appendEvent(e: LedgerEventInput) {
    return this.lock(async () => {
      const events = (await this.readJSON<LedgerEvent[]>(this.ledgerPath())) ?? [];
      const ev = buildEvent(events[events.length - 1], e);
      events.push(ev);
      await this.writeJSON(this.ledgerPath(), events);
      return ev;
    });
  }
  async listEvents() {
    return (await this.readJSON<LedgerEvent[]>(this.ledgerPath())) ?? [];
  }
  private archivePath() {
    return path.join(this.root, "ledger-archive.json");
  }
  resetLedger() {
    return this.lock(async () => {
      const old = (await this.readJSON<LedgerEvent[]>(this.ledgerPath())) ?? [];
      if (old.length) {
        const archive = (await this.readJSON<LedgerEvent[]>(this.archivePath())) ?? [];
        await this.writeJSON(this.archivePath(), [...archive, ...old]);
      }
      await this.writeJSON(this.ledgerPath(), []);
    });
  }
  async listArchivedEvents() {
    return (await this.readJSON<LedgerEvent[]>(this.archivePath())) ?? [];
  }
}
