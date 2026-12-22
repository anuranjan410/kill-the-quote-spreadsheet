"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { Computed } from "@/lib/compute";
import type { AwardRecord, FxApproval, OutboxMessage, Override, Rfq, SourceDocument } from "@/lib/domain/types";
import type { DocChecks } from "@/lib/extract/summary";

export type Role = "buyer" | "approver";

export interface ViewState {
  rfq: Rfq;
  documents: SourceDocument[];
  fx: FxApproval[];
  outbox: OutboxMessage[];
  awards: AwardRecord[];
  overrides: Override[];
  extractionsMeta: Record<string, { summary: string; model: string; durationMs: number; extractedAt: string; kind: string; lines: number; warnings: string[]; checks?: DocChecks }>;
  computed: Computed;
  model: string;
  seededAt: string;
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
  // Identical requests already on their way (stops double-click duplicates of submit, release, decisions).
  const sending = useRef(new Set<string>());
  const seededAt = useRef<string | null>(null);
  // In-page password box (replaces window.prompt, which shows the secret in clear and looks like a phishing popup).
  const [ask, setAsk] = useState<{ title: string; resolve: (v: string | null) => void } | null>(null);
  // "Process all" fires many requests at once; they must share one dialog, or all but the last would wait forever.
  const askPending = useRef(new Map<string, Promise<string | null>>());
  const askSecret = useCallback((title: string) => {
    const open = askPending.current.get(title);
    if (open) return open;
    const p = new Promise<string | null>((resolve) =>
      setAsk({
        title,
        resolve: (v) => {
          askPending.current.delete(title);
          resolve(v);
        },
      }),
    );
    askPending.current.set(title, p);
    return p;
  }, []);

  useEffect(() => {
    // Read the saved role after hydration (localStorage is not available on the server).
    const r = window.localStorage.getItem("role");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (r === "buyer" || r === "approver") setRoleState(r);
  }, []);
  const setRole = (r: Role) => {
    setRoleState(r);
    window.localStorage.setItem("role", r);
    // Leaving the finance seat forgets its PIN: coming back means entering it again.
    if (r === "buyer") window.sessionStorage.removeItem("approverPin");
    // Pull the latest data so the other person's decisions show up straight away after the switch.
    void refreshRef.current?.();
  };
  const refreshRef = useRef<(() => Promise<void>) | null>(null);

  const headers = useCallback(
    (): Record<string, string> => {
      const h: Record<string, string> = { "content-type": "application/json", "x-role": role, "x-actor": ACTORS[role] };
      const pc = typeof window !== "undefined" ? window.localStorage.getItem("passcode") : null;
      if (pc) h["x-demo-passcode"] = pc;
      if (seededAt.current) h["x-workspace"] = seededAt.current;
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
      const v = (await r.json()) as ViewState;
      seededAt.current = v.seededAt;
      setView(v);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      inflight.current = false;
    }
  }, []);

  const api = useCallback(
    async <T,>(path: string, body?: unknown, method = "POST"): Promise<T> => {
      const key = `${method} ${path} ${JSON.stringify(body ?? null)}`;
      // Read-only scenario previews may repeat; the guard is only for actions that write.
      const readOnly = path === "/api/award" && (body as { action?: string } | undefined)?.action === "run";
      if (!readOnly && sending.current.has(key)) throw new Error("Already sent. Wait for the first click to finish.");
      if (!readOnly) sending.current.add(key);
      setBusy(true);
      try {
        const send = (extra: Record<string, string> = {}) => {
          const h = headers();
          const pin = role === "approver" ? window.sessionStorage.getItem("approverPin") : null;
          if (pin) h["x-approver-passcode"] = pin;
          return fetch(path, { method, headers: { ...h, ...extra }, body: body === undefined ? undefined : JSON.stringify(body) });
        };
        let r = await send();
        if (r.status === 401) {
          const why = (await r.clone().json().catch(() => ({}))) as { needApproverPin?: boolean };
          if (why.needApproverPin) {
            window.sessionStorage.removeItem("approverPin"); // a stored PIN that failed must not be resent
            // Finance decisions need the approver's own PIN, so the buyer can't approve by switching the dropdown.
            const pin = await askSecret("Finance approver PIN. Only the finance approver should know this.");
            if (pin) {
              window.sessionStorage.setItem("approverPin", pin);
              r = await send({ "x-approver-passcode": pin });
              if (r.status === 401) window.sessionStorage.removeItem("approverPin");
            }
          } else {
            const pc = await askSecret("This demo is protected. Enter the demo passcode.");
            if (pc) {
              window.localStorage.setItem("passcode", pc);
              r = await send({ "x-demo-passcode": pc });
            }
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
        if (!readOnly) sending.current.delete(key);
        setBusy(false);
      }
    },
    [headers, role, askSecret],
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

  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  const value = useMemo(() => ({ view, error, role, actor: ACTORS[role], setRole, refresh, api, busy }), [view, error, role, refresh, api, busy]);
  return (
    <WorkspaceCtx.Provider value={value}>
      {children}
      {ask && (
        <SecretDialog
          title={ask.title}
          onDone={(v) => {
            ask.resolve(v);
            setAsk(null);
          }}
        />
      )}
    </WorkspaceCtx.Provider>
  );
}

function SecretDialog({ title, onDone }: { title: string; onDone: (v: string | null) => void }) {
  const [v, setV] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus(), []);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" onKeyDown={(e) => e.key === "Escape" && onDone(null)}>
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="secret-title"
        className="w-full max-w-sm rounded-lg bg-white p-5 shadow-xl"
        onSubmit={(e) => {
          e.preventDefault();
          onDone(v || null);
        }}
      >
        <h2 id="secret-title" className="text-base font-semibold text-ink">{title}</h2>
        <label className="mt-3 block text-sm">
          <span className="sr-only">Passcode</span>
          <input ref={input} type="password" autoComplete="off" value={v} onChange={(e) => setV(e.target.value)} className="w-full rounded-md border border-slate-300 px-3 py-2" />
        </label>
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={() => onDone(null)} className="rounded-md px-3 py-1.5 text-sm ring-1 ring-slate-300 hover:bg-slate-50">Cancel</button>
          <button type="submit" className="rounded-md bg-brand px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-hover">Continue</button>
        </div>
      </form>
    </div>
  );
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
