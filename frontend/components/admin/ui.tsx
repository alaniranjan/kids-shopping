"use client";

// Small building blocks for the admin panel: one simple, consistent look everywhere.
import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";

export function Card({ title, action, children, pad = true, className = "" }: { title?: ReactNode; action?: ReactNode; children: ReactNode; pad?: boolean; className?: string }) {
  return (
    <section className={`rounded-xl border border-black/5 bg-white shadow-[0_1px_0_rgba(0,0,0,.05)] ${className}`}>
      {(title || action) && (
        <div className={`flex items-center justify-between gap-3 ${pad ? "px-4 pt-4" : "border-b border-slate-100 px-4 py-3"}`}>
          {title && <h3 className="text-sm font-semibold text-slate-900">{title}</h3>}
          {action}
        </div>
      )}
      <div className={pad ? "p-4" : ""}>{children}</div>
    </section>
  );
}

export function PageHeader({ title, back, actions, sub }: { title: ReactNode; back?: () => void; actions?: ReactNode; sub?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3">
      {back && (
        <button onClick={back} aria-label="Back" className="grid size-8 place-items-center rounded-lg hover:bg-black/5">
          <ArrowLeft className="size-4" />
        </button>
      )}
      <div className="mr-auto min-w-0">
        <h1 className="truncate text-xl font-bold text-slate-900">{title}</h1>
        {sub && <div className="mt-0.5 text-sm text-slate-500">{sub}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

type BtnProps = { children: ReactNode; onClick?: () => void; primary?: boolean; danger?: boolean; disabled?: boolean; type?: "button" | "submit"; href?: string; small?: boolean };

export function Button({ children, onClick, primary, danger, disabled, type = "button", href, small }: BtnProps) {
  const cls = `inline-flex items-center gap-1.5 rounded-lg font-semibold transition disabled:opacity-50 ${small ? "px-2.5 py-1 text-xs" : "px-3 py-1.5 text-sm"} ${
    primary
      ? "bg-slate-900 text-white shadow-[inset_0_-1px_0_rgba(255,255,255,.2)] hover:bg-slate-800"
      : danger
        ? "bg-rose-600 text-white hover:bg-rose-700"
        : "border border-slate-300 bg-white text-slate-800 shadow-[0_1px_0_rgba(0,0,0,.05)] hover:bg-slate-50"
  }`;
  if (href) return <a href={href} className={cls}>{children}</a>;
  return <button type={type} onClick={onClick} disabled={disabled} className={cls}>{children}</button>;
}

const TONES = {
  green: "bg-emerald-100 text-emerald-800",
  yellow: "bg-amber-100 text-amber-800",
  red: "bg-rose-100 text-rose-800",
  blue: "bg-sky-100 text-sky-800",
  gray: "bg-slate-200/70 text-slate-700",
} as const;

export function Badge({ tone = "gray", children, dot }: { tone?: keyof typeof TONES; children: ReactNode; dot?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${TONES[tone]}`}>
      {dot && <span className="size-1.5 rounded-full bg-current opacity-70" />}
      {children}
    </span>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: string; count?: number }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="flex gap-1 overflow-x-auto px-2 pt-2">
      {tabs.map((t) => (
        <button key={t.id} onClick={() => onChange(t.id)} className={`shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium ${value === t.id ? "bg-slate-200/70 text-slate-900" : "text-slate-600 hover:bg-slate-100"}`}>
          {t.label}{t.count !== undefined && <span className="ml-1 text-slate-400">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export const field = "w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm outline-none focus:border-slate-900 focus:ring-1 focus:ring-slate-900";
export const label = "mb-1 block text-xs font-medium text-slate-700";
export const th = "px-3 py-2 text-left text-xs font-medium text-slate-500";
export const td = "px-3 py-2.5 text-sm";

export function Empty({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="px-6 py-14 text-center">
      <p className="font-semibold text-slate-900">{title}</p>
      {text && <p className="mt-1 text-sm text-slate-500">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
