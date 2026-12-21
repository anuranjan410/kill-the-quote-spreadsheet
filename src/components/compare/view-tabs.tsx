"use client";

import { useRef } from "react";
import { cx } from "@/components/ui";

export const VIEWS = [
  { id: "table", label: "Table", hint: "Every price and its trust status" },
  { id: "heatmap", label: "Heatmap", hint: "% above the best eligible price" },
  { id: "coverage", label: "Coverage", hint: "How much of the RFQ each supplier's prices cover" },
] as const;
export type ViewId = (typeof VIEWS)[number]["id"];
export const isViewId = (v: string | null): v is ViewId => VIEWS.some((x) => x.id === v);
export const panelId = "compare-view-panel";
export const tabId = (v: ViewId) => `compare-tab-${v}`;

/** WAI-ARIA APG tabs with automatic activation: arrows, Home and End move and select. */
export function ViewTabs({ value, onChange }: { value: ViewId; onChange: (v: ViewId) => void }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const move = (i: number) => {
    const n = (i + VIEWS.length) % VIEWS.length;
    onChange(VIEWS[n].id);
    refs.current[n]?.focus();
  };
  const at = VIEWS.findIndex((v) => v.id === value);
  return (
    <div
      role="tablist"
      aria-label="Comparison view"
      className="inline-flex rounded-lg bg-slate-100 p-0.5"
      onKeyDown={(e) => {
        const k = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: VIEWS.length - 1 }[e.key];
        if (k !== undefined) {
          e.preventDefault();
          move(k);
        }
      }}
    >
      {VIEWS.map((v, i) => (
        <button
          key={v.id}
          ref={(el) => {
            refs.current[i] = el;
          }}
          id={tabId(v.id)}
          role="tab"
          type="button"
          aria-selected={value === v.id}
          aria-controls={panelId}
          tabIndex={value === v.id ? 0 : -1}
          title={v.hint}
          onClick={() => onChange(v.id)}
          className={cx(
            "rounded-md px-3 py-1.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-blue-600",
            value === v.id ? "bg-white text-slate-900 shadow-sm" : "text-slate-700 hover:text-slate-900",
          )}
        >
          {v.label}
        </button>
      ))}
    </div>
  );
}
