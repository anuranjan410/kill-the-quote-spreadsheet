export interface LedgerEventInput {
  actor: string;
  role: "buyer" | "approver" | "system";
  type: string;
  subject: string; // e.g. "northstar/L05", "doc:abc", "award:xyz"
  before?: unknown;
  after?: unknown;
  reason?: string;
}

export interface LedgerEvent extends LedgerEventInput {
  seq: number;
  at: string;
  prevHash: string;
  hash: string;
}

export interface StoredFile {
  bytes: Buffer;
  mime: string;
}

export interface Store {
  getJSON<T>(key: string): Promise<T | null>;
  putJSON<T>(key: string, value: T): Promise<void>;
  /** Atomic read-modify-write. */
  update<T>(key: string, fn: (current: T | null) => T): Promise<T>;
  listKeys(prefix: string): Promise<string[]>;
  deletePrefix(prefix: string): Promise<void>;
  putFile(id: string, bytes: Buffer, mime: string): Promise<void>;
  getFile(id: string): Promise<StoredFile | null>;
  appendEvent(e: LedgerEventInput): Promise<LedgerEvent>;
  listEvents(): Promise<LedgerEvent[]>;
  resetLedger(): Promise<void>;
}
