"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ROLE_LOOK, workFor } from "./my-work";
import { label, type Label } from "@/lib/copy/labels";
import { StageBar } from "./stage-bar";
import { useWorkspace, type Role } from "./workspace";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

const TONES = {
  green: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  amber: "bg-amber-50 text-amber-800 ring-amber-200",
  red: "bg-rose-50 text-rose-800 ring-rose-200",
  grey: "bg-slate-100 text-slate-700 ring-slate-200",
  blue: "bg-blue-50 text-blue-800 ring-blue-200",
  teal: "bg-teal-50 text-teal-800 ring-teal-200",
} as const;
export type Tone = keyof typeof TONES;

export function Badge({ tone = "grey", children, title }: { tone?: Tone; children: React.ReactNode; title?: string }) {
  return (
    <span title={title} className={cx("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap", TONES[tone])}>
      {children}
    </span>
  );
}

export const qualTone = (s: string): Tone => (s === "PASS" ? "green" : s === "FAIL" ? "red" : s === "NEEDS_REVIEW" ? "amber" : "grey");
export const compTone = (s: string): Tone => (s === "COMPARABLE" ? "green" : s === "PARTIALLY_COMPARABLE" ? "amber" : "red");
export const sevTone = (s: string): Tone => (s === "blocking" ? "red" : s === "review" ? "amber" : "blue");
export const docTone = (s: string): Tone => (s === "extracted" ? "green" : s === "failed" ? "red" : s === "received" ? "grey" : "teal");

/** A status with plain words and an icon, so it never relies on colour alone. The machine code stays in the tooltip. */
export function StatusBadge({ map, code, tone }: { map: Record<string, Label>; code: string; tone: Tone }) {
  const l = label(map, code);
  return (
    <Badge tone={tone} title={`${l.help} (${code})`}>
      {l.icon && <span aria-hidden="true">{l.icon}</span>}
      {l.text}
    </Badge>
  );
}

export function Button({ children, onClick, kind = "secondary", disabled, type = "button", title, small }: { children: React.ReactNode; onClick?: () => void; kind?: "primary" | "secondary" | "danger" | "ghost"; disabled?: boolean; type?: "button" | "submit"; title?: string; small?: boolean }) {
  const k = {
    primary: "bg-brand text-white hover:bg-brand-hover disabled:bg-slate-500",
    secondary: "bg-white text-slate-800 ring-1 ring-inset ring-slate-300 hover:bg-slate-50 disabled:text-slate-400",
    danger: "bg-rose-600 text-white hover:bg-rose-500 disabled:bg-rose-300",
    ghost: "text-slate-700 hover:bg-slate-100 disabled:text-slate-400",
  }[kind];
  return (
    <button type={type} title={title} onClick={onClick} disabled={disabled} className={cx("inline-flex items-center gap-1.5 rounded-md font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed", small ? "px-2 py-1 text-xs" : "px-3 py-1.5 text-sm", k)}>
      {children}
    </button>
  );
}

export function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cx("rounded-lg border border-slate-200 bg-white", className)}>{children}</div>;
}

export function PageTitle({ title, sub, right }: { title: string; sub?: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold text-ink">{title}</h1>
        {sub && <p className="mt-0.5 max-w-[60ch] text-sm text-slate-600">{sub}</p>}
      </div>
      {right && <div className="flex flex-wrap items-center gap-2">{right}</div>}
    </div>
  );
}

/** Answers "what is this page for and what do I do next" at the top of every working page. */
export function PageIntro({ purpose, next, nextHref, nextLabel }: { purpose: string; next: string; nextHref?: string; nextLabel?: string }) {
  return (
    <div className="mb-4 grid gap-x-8 gap-y-1 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm md:grid-cols-2">
      <p><span className="font-semibold text-ink">What this page is for: </span><span className="text-slate-700">{purpose}</span></p>
      <p>
        <span className="font-semibold text-ink">Do next: </span><span className="text-slate-700">{next}</span>
        {nextHref && <> <Link href={nextHref} className="font-medium text-blue-700 underline">{nextLabel ?? "Go"}</Link></>}
      </p>
    </div>
  );
}

const NAV = [
  { href: "/copilot", label: "RFx copilot" },
  { href: "/", label: "Inbox" },
  { href: "/compare", label: "Comparison" },
  { href: "/exceptions", label: "Exceptions" },
  { href: "/analyst", label: "Ask the analyst" },
  { href: "/award", label: "Award" },
  { href: "/ledger", label: "Ledger" },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { view, role, setRole, error, actor } = useWorkspace();
  // The badge counts what THIS role has to act on, so it differs for buyer and finance.
  const blocking = view ? workFor(role, view.computed, view.awards, actor).items.filter((i) => i.tone !== "grey").length : 0; // same items the panel marks "action" or "check"
  const look = ROLE_LOOK[role];
  return (
    <div className="min-h-full bg-slate-50 text-slate-900">
      <div className="bg-amber-100 px-4 py-1 text-center text-xs text-amber-900">Prototype · all companies, suppliers and prices are synthetic · emails are not sent (outbox stub)</div>
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className={cx("h-1", look.band)} aria-hidden="true" />
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2">
          <Link href="/" className="font-semibold tracking-tight">Quote Desk</Link>
          <nav aria-label="Main" className="flex flex-wrap gap-1">
            {NAV.map((n) => {
              const active = n.href === "/" ? path === "/" : path.startsWith(n.href);
              return (
                <Link key={n.href} href={n.href} aria-current={active ? "page" : undefined} className={cx("rounded-md px-2.5 py-1 text-sm", active ? "bg-brand text-white" : "text-slate-700 hover:bg-slate-100")}>
                  {n.label}
                  {n.href === "/" && blocking > 0 && <span className="ml-1.5 rounded-full bg-rose-600 px-1.5 text-xs text-white" title="Items that need you">{blocking}</span>}
                </Link>
              );
            })}
          </nav>
          <div className="ml-auto flex items-center gap-2 text-sm">
            <label htmlFor="role" className="text-slate-600">Acting as (demo)</label>
            <select id="role" value={role} onChange={(e) => setRole(e.target.value as Role)} className={cx("rounded-md px-2 py-1 text-sm font-medium ring-1", look.chip)}>
              <option value="buyer">Priya · Category buyer</option>
              <option value="approver">Amit · Finance approver</option>
            </select>
          </div>
        </div>
      </header>
      <StageBar />
      {error && <div role="alert" className="bg-rose-50 px-4 py-2 text-sm text-rose-800">Could not load the workspace: {error}</div>}
      <main className="mx-auto max-w-[1400px] px-4 py-5">{children}</main>
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-600">{children}</div>;
}

/** Renders its children only once the workspace has loaded (pages rely on it being present). */
export function Ready({ children }: { children: React.ReactNode }) {
  const { view } = useWorkspace();
  return view ? <>{children}</> : <p className="text-sm text-slate-600">Loading workspace…</p>;
}
