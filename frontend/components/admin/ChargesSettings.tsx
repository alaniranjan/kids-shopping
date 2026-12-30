"use client";

import { useEffect, useState } from "react";
import { CircleAlert, Save } from "lucide-react";
import { rupees } from "@/lib/catalog";
import { api } from "@/lib/auth-client";
import { priceOrder, type Charges } from "@/lib/pricing";
import { Button, Card, PageHeader, field } from "./ui";

const input = `${field} mt-1`;
const label = "block text-xs font-medium text-slate-700";

export default function ChargesSettings({ notify }: { notify: (m: string) => void }) {
  const [c, setC] = useState<Charges | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sample, setSample] = useState(800);

  useEffect(() => { api<{ charges: Charges }>("/api/admin/settings").then((d) => setC(d.charges)).catch((e) => setError(e.message)); }, []);
  if (!c) return <p className="p-8 text-center text-slate-500">{error ?? "Loading settings…"}</p>;

  const setSurge = (k: keyof Charges["surge"], v: unknown) => setC({ ...c, surge: { ...c.surge, [k]: v } });
  const num = (v: string) => (v === "" ? 0 : Number(v.replace(/[^\d.]/g, "")));

  const save = async () => {
    setError(null);
    setBusy(true);
    try {
      const d = await api<{ charges: Charges }>("/api/admin/settings", c, "PUT");
      setC(d.charges);
      notify("Settings saved. New orders use them now.");
    } catch (e) { setError((e as Error).message); }
    setBusy(false);
  };

  const preview = (mode: "delivery" | "pickup") => priceOrder(sample, mode, c);

  return (
    <>
    <PageHeader title="Settings" sub="Delivery fee and surge charge. New orders use these straight away." actions={<Button primary onClick={save} disabled={busy}><Save className="size-4" />{busy ? "Saving…" : "Save"}</Button>} />
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <div className="space-y-4">
        <Card>
          <div className="flex items-center justify-between gap-3">
            <div><h3 className="text-sm font-semibold text-slate-900">Surge charge</h3><p className="text-sm text-slate-500">An extra charge added on top of the order price, e.g. during festivals, rain or busy hours.</p></div>
            <label className="flex shrink-0 cursor-pointer items-center gap-2 text-sm font-semibold">
              <input type="checkbox" className="size-5" checked={c.surge.enabled} onChange={(e) => setSurge("enabled", e.target.checked)} />{c.surge.enabled ? "On" : "Off"}
            </label>
          </div>
          <div className={`mt-4 grid gap-3 sm:grid-cols-2 ${c.surge.enabled ? "" : "opacity-50"}`}>
            <label className={`${label} sm:col-span-2`}>Name customers see<input className={input} value={c.surge.label} onChange={(e) => setSurge("label", e.target.value)} placeholder="Surge charge" /></label>
            <label className={label}>Charge type
              <select className={input} value={c.surge.type} onChange={(e) => setSurge("type", e.target.value)}>
                <option value="flat">Fixed amount (₹)</option><option value="percent">Percentage of order (%)</option>
              </select>
            </label>
            <label className={label}>{c.surge.type === "percent" ? "Percentage (%)" : "Amount (₹)"}<input className={input} inputMode="decimal" value={c.surge.value || ""} onChange={(e) => setSurge("value", num(e.target.value))} placeholder="0" /></label>
            <label className={label}>Apply to
              <select className={input} value={c.surge.appliesTo} onChange={(e) => setSurge("appliesTo", e.target.value)}>
                <option value="delivery">Home delivery orders only</option><option value="all">All orders (delivery and pickup)</option>
              </select>
            </label>
            <label className={label}>Only for orders of at least (₹)<input className={input} inputMode="numeric" value={c.surge.minOrder || ""} onChange={(e) => setSurge("minOrder", num(e.target.value))} placeholder="0 = every order" /></label>
          </div>
        </Card>

        <Card title="Delivery fee">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={label}>Home delivery fee (₹)<input className={input} inputMode="numeric" value={c.deliveryFee} onChange={(e) => setC({ ...c, deliveryFee: num(e.target.value) })} /></label>
            <label className={label}>Free delivery for orders of at least (₹)<input className={input} inputMode="numeric" value={c.freeDeliveryAbove} onChange={(e) => setC({ ...c, freeDeliveryAbove: num(e.target.value) })} /><span className="font-normal">0 = delivery is never free</span></label>
          </div>
        </Card>

        {error && <p className="flex gap-2 rounded-xl bg-rose-50 p-3 text-sm font-semibold text-coral"><CircleAlert className="size-4 shrink-0" />{error}</p>}
      </div>

      <Card title="Preview" className="h-fit lg:sticky lg:top-20">
        <label className={label}>Order subtotal (₹)<input className={input} inputMode="numeric" value={sample} onChange={(e) => setSample(num(e.target.value))} /></label>
        {(["delivery", "pickup"] as const).map((m) => {
          const p = preview(m);
          return (
            <dl key={m} className="mt-4 space-y-1 rounded-lg bg-slate-50 p-3 text-sm">
              <dt className="font-semibold">{m === "delivery" ? "Home delivery" : "Store pickup"}</dt>
              <div className="flex justify-between"><span className="text-slate-500">Subtotal</span><span>{rupees(sample)}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Delivery</span><span>{p.deliveryFee ? rupees(p.deliveryFee) : "FREE"}</span></div>
              {p.surcharge > 0 && <div className="flex justify-between"><span className="text-slate-500">{p.surchargeLabel}</span><span>{rupees(p.surcharge)}</span></div>}
              <div className="flex justify-between border-t border-slate-200 pt-1 font-black"><span>Total</span><span>{rupees(p.total)}</span></div>
            </dl>
          );
        })}
        <p className="mt-3 text-xs text-slate-500">The preview uses the values above before saving. Orders already placed keep the charges they were placed with.</p>
      </Card>
    </div>
    </>
  );
}
