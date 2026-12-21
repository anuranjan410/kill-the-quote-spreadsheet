import path from "node:path";
import { FileStore } from "./file";
import { PostgresStore } from "./postgres";
import type { Store } from "./types";

let store: Store | null = null;

export function getStore(): Store {
  if (!store) {
    const url = process.env.DATABASE_URL;
    store = url ? new PostgresStore(url) : new FileStore(process.env.LOCAL_STORE_DIR || path.join(process.cwd(), ".local-store"));
  }
  return store;
}

export type { Store, LedgerEvent, LedgerEventInput } from "./types";
