"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { Computed } from "@/lib/compute";
import type { AwardRecord, FxApproval, OutboxMessage, Override, Rfq, SourceDocument } from "@/lib/domain/types";

export type Role = "buyer" | "approver";

export interface ViewState {
  rfq: Rfq;
  documents: SourceDocument[];
  fx: FxApproval[];
  outbox: OutboxMessage[];
  awards: AwardRecord[];
  overrides: Override[];
  extractionsMeta: Record<string, { summary: string; model: string; durationMs: number; extractedAt: string; kind: string; lines: number; warnings: string[] }>;
  computed: Computed;
  model: string;
}

interface Ctx {
  view: ViewState | null;
  error: string | null;
  role: Role;
  actor: string;
  setRole: (r: Role) => void;
  refresh: () => Promise<void>;
  api: <T = unknown>(path: string, body?: unknown, method?: string) => Promise<T>;
  busy: boolean;
}

const WorkspaceCtx = createContext<Ctx | null>(null);
export const ACTORS: Record<Role, string> = { buyer: "Priya (Category buyer)", approver: "Amit (Finance approver)" };

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [view, setView] = useState<ViewState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [role, setRoleState] = useState<Role>("buyer");
  const [busy, setBusy] = useState(false);
  const inflight = useRef(false);

  useEffect(() => {
    // Read the saved role after hydration (localStorage is not available on the server).
    const r = window.localStorage.getItem("role");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (r === "buyer" || r === "approver") setRoleState(r);
  }, []);
  const setRole = (r: Role) => {
    setRoleState(r);
    window.localStorage.setItem("role", r);
  };

  const headers = useCallback(
    (): Record<string, string> => {
      const h: Record<string, string> = { "content-type": "application/json", "x-role": role, "x-actor": ACTORS[role] };
      const pc = typeof window !== "undefined" ? window.localStorage.getItem("passcode") : null;
      if (pc) h["x-demo-passcode"] = pc;
      return h;
    },
    [role],
  );

  const refresh = useCallback(async () => {
    if (inflight.current) return;
    inflight.current = true;
    try {
      const r = await fetch("/api/state", { cache: "no-store" });
      if (!r.ok) throw new Error(`State request failed (${r.status})`);
      setView(await r.json());
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      inflight.current = false;
    }
  }, []);

  const api = useCallback(
    async <T,>(path: string, body?: unknown, method = "POST"): Promise<T> => {
      setBusy(true);
      try {
        let r = await fetch(path, { method, headers: headers(), body: body === undefined ? undefined : JSON.stringify(body) });
        if (r.status === 401) {
          const pc = window.prompt("This demo is protected. Enter the demo passcode:");
          if (pc) {
            window.localStorage.setItem("passcode", pc);
            r = await fetch(path, { method, headers: { ...headers(), "x-demo-passcode": pc }, body: body === undefined ? undefined : JSON.stringify(body) });
          }
        }
        const data = await r.json().catch(() => ({}));
        if (!r.ok) {
          const err = new Error((data as { error?: string }).error ?? `Request failed (${r.status})`) as Error & { data?: unknown; status?: number };
          err.data = data;
          err.status = r.status;
          throw err;
        }
        return data as T;
      } finally {
        setBusy(false);
      }
    },
    [headers],
  );

  useEffect(() => {
    // Initial load from the server; setState happens after the fetch resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh();
  }, [refresh]);

  // Poll while any document is being read, and pick up attachments found inside emails.
  const working = view?.documents.some((d) => d.status === "queued" || d.status === "processing");
  useEffect(() => {
    if (!working) return;
    const t = setInterval(refresh, 2500);
    return () => clearInterval(t);
  }, [working, refresh]);

  const value = useMemo(() => ({ view, error, role, actor: ACTORS[role], setRole, refresh, api, busy }), [view, error, role, refresh, api, busy]);
  return <WorkspaceCtx.Provider value={value}>{children}</WorkspaceCtx.Provider>;
}

export function useWorkspace() {
  const c = useContext(WorkspaceCtx);
  if (!c) throw new Error("useWorkspace outside provider");
  return c;
}

// ---------- formatting ----------
export const inr = (n: number | null | undefined, digits = 2) =>
  n === null || n === undefined ? "—" : "₹" + n.toLocaleString("en-IN", { minimumFractionDigits: digits, maximumFractionDigits: digits });
export const inrBig = (n: number | null | undefined) => {
  if (n === null || n === undefined) return "—";
  if (Math.abs(n) >= 1e7) return `₹${(n / 1e7).toLocaleString("en-IN", { maximumFractionDigits: 2 })} cr`;
  if (Math.abs(n) >= 1e5) return `₹${(n / 1e5).toLocaleString("en-IN", { maximumFractionDigits: 2 })} lakh`;
  return inr(n, 0);
};
export const when = (iso: string | undefined) => (iso ? new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "");

export function supplierName(view: ViewState | null, id: string) {
  return view?.computed.suppliers.find((s) => s.supplier.id === id)?.supplier.name ?? id;
}
