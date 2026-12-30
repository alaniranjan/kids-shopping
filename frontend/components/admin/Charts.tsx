"use client";

import { useEffect, useRef, useState } from "react";
import { rupees } from "@/lib/catalog";

const SERIES = "#257de0"; // categorical slot 1 (validated default palette)

const short = (n: number) => (n >= 100000 ? `₹${Math.round(n / 1000) / 100}L` : n >= 1000 ? `₹${Math.round(n / 100) / 10}k` : `₹${n}`);

// Daily sales columns with a hover tooltip and a table view.
export function DailySales({ data }: { data: { day: string; orders: number; sales: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  // Draw at the card's real width so labels keep their normal size on any screen.
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  useEffect(() => {
    if (!box.current) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, [table]);
  const max = Math.max(1, ...data.map((d) => d.sales));
  const step = Math.pow(10, Math.floor(Math.log10(max)));
  const top = Math.ceil(max / step) * step;
  const ticks = [0, top / 2, top];
  const W = width, H = 180, L = 52, B = 22;
  const band = (W - L) / data.length;
  const bar = Math.min(24, band - 2);
  const label = (d: string) => new Date(d + "T00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  const every = Math.ceil(data.length / Math.max(2, Math.floor(width / 110)));

  return (
    <div>
      <div className="mb-2 flex justify-end">
        <button onClick={() => setTable(!table)} className="text-xs font-bold text-ocean underline">{table ? "Show chart" : "Show table"}</button>
      </div>
      {table ? (
        <div className="max-h-56 overflow-auto text-sm">
          <table className="w-full"><thead className="text-left text-xs text-slate-500"><tr><th className="py-1">Day</th><th>Orders</th><th className="text-right">Sales</th></tr></thead>
            <tbody>{data.map((d) => <tr key={d.day} className="border-t border-slate-100"><td className="py-1">{label(d.day)}</td><td>{d.orders}</td><td className="text-right">{rupees(d.sales)}</td></tr>)}</tbody></table>
        </div>
      ) : (
        <div className="relative" ref={box}>
          <svg viewBox={`0 0 ${W} ${H + B}`} className="w-full" role="img" aria-label="Sales per day">
            {ticks.map((t) => {
              const y = H - (t / top) * (H - 10);
              return <g key={t}><line x1={L} x2={W} y1={y} y2={y} stroke="#e2e8f0" strokeWidth={1} /><text x={L - 6} y={y + 4} textAnchor="end" fontSize={11} fill="#64748b">{short(t)}</text></g>;
            })}
            {data.map((d, i) => {
              const h = (d.sales / top) * (H - 10);
              const x = L + i * band + (band - bar) / 2;
              const r = Math.min(4, h);
              return (
                <g key={d.day} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
                  <rect x={L + i * band} y={0} width={band} height={H} fill="transparent" />
                  {h > 0 && <path d={`M${x},${H} V${H - h + r} Q${x},${H - h} ${x + r},${H - h} H${x + bar - r} Q${x + bar},${H - h} ${x + bar},${H - h + r} V${H} Z`} fill={SERIES} opacity={hover === null || hover === i ? 1 : 0.45} />}
                  {i % every === 0 && <text x={L + i * band + band / 2} y={H + 16} textAnchor="middle" fontSize={11} fill="#64748b">{label(d.day)}</text>}
                </g>
              );
            })}
          </svg>
          {hover !== null && (
            <div className="pointer-events-none absolute top-0 rounded-lg bg-ink px-3 py-2 text-xs text-white shadow-lg" style={{ left: `${Math.min(80, ((L + hover * band) / W) * 100)}%` }}>
              <b>{label(data[hover].day)}</b><br />{rupees(data[hover].sales)} · {data[hover].orders} order{data[hover].orders === 1 ? "" : "s"}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Ranked horizontal bars (one series) with the value at the bar end.
export function RankBars({ rows, empty = "No sales in this period yet." }: { rows: { label: string; value: number; sub?: string }[]; empty?: string }) {
  if (!rows.length) return <p className="py-6 text-center text-sm text-slate-500">{empty}</p>;
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.label} className="text-sm" title={`${r.label}: ${rupees(r.value)}${r.sub ? ` · ${r.sub}` : ""}`}>
          <div className="mb-1 flex justify-between gap-2"><span className="truncate font-semibold">{r.label}</span><span className="shrink-0 font-bold">{rupees(r.value)}{r.sub && <span className="font-normal text-slate-500"> · {r.sub}</span>}</span></div>
          <div className="h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full" style={{ width: `${Math.max(2, (r.value / max) * 100)}%`, background: SERIES }} /></div>
        </li>
      ))}
    </ul>
  );
}
