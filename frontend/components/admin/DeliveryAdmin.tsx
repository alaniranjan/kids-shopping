"use client";

// Admin: draw delivery zones on the map, mark express areas, move the store pin, and set store hours / slots.
import { useEffect, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import { MapPin, Pencil, Plus, Save, Trash2, Undo2, X, Zap } from "lucide-react";
import { rupees } from "@/lib/catalog";
import { api } from "@/lib/auth-client";
import { clock, coverage, expressOpenNow, hoursText, isOpenNow, makeSlots, toMinutes, type DeliverySettings, type LatLng, type Zone } from "@/lib/delivery";
import { dotIcon, useLeaflet, ZONE_COLOR } from "@/components/map/useLeaflet";
import { Badge, Button, Card, PageHeader, field } from "./ui";

const label = "block text-xs font-medium text-slate-700";
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const r6 = (n: number) => Math.round(n * 1e6) / 1e6;

export default function DeliveryAdmin({ notify }: { notify: (m: string) => void }) {
  const [d, setD] = useState<DeliverySettings | null>(null);
  const [saved, setSaved] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ delivery: DeliverySettings }>("/api/admin/delivery").then((x) => { setD(x.delivery); setSaved(JSON.stringify(x.delivery)); }).catch((e) => setError(e.message));
  }, []);
  if (!d) return <p className="p-8 text-center text-slate-500">{error ?? "Loading delivery settings…"}</p>;

  const dirty = JSON.stringify(d) !== saved;
  const save = async () => {
    setError(null); setBusy(true);
    try {
      const x = await api<{ delivery: DeliverySettings }>("/api/admin/delivery", d, "PUT");
      setD(x.delivery); setSaved(JSON.stringify(x.delivery));
      notify("Saved — the shop uses these areas and hours now");
    } catch (e) { setError((e as Error).message); }
    setBusy(false);
  };

  return (
    <>
      <PageHeader title="Delivery" sub="Draw where you deliver, mark express areas, and set store hours. Customers outside every area see “not serviceable”."
        actions={<>{dirty && <span className="text-xs font-medium text-amber-700">Unsaved changes</span>}<Button primary onClick={save} disabled={busy || !dirty}><Save className="size-4" />{busy ? "Saving…" : "Save"}</Button></>} />
      {error && <p className="mb-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm font-medium text-rose-800">{error}</p>}
      <ZonesEditor d={d} setD={setD} />
      <HoursCard d={d} setD={setD} />
    </>
  );
}

// ── Map + zone list ──────────────────────────────────────────────────────
type Draft = { kind: Zone["kind"]; points: LatLng[] };

function ZonesEditor({ d, setD }: { d: DeliverySettings; setD: (d: DeliverySettings) => void }) {
  const el = useRef<HTMLDivElement>(null);
  const mapApi = useLeaflet(el, [d.store.lat, d.store.lng], 13);
  const [selected, setSelected] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [test, setTest] = useState<LatLng | null>(null);
  const layers = useRef<Leaflet.LayerGroup | null>(null);
  const fitted = useRef(false);
  // Latest values for Leaflet event handlers.
  const live = useRef({ d, draft, setD, setDraft, setSelected, setTest });
  live.current = { d, draft, setD, setDraft, setSelected, setTest };

  const setZone = (id: string, patch: Partial<Zone>) => setD({ ...d, zones: d.zones.map((z) => (z.id === id ? { ...z, ...patch } : z)) });

  const finish = () => {
    const cur = live.current.draft;
    if (!cur || cur.points.length < 3) return;
    const id = `z-${Date.now().toString(36)}`;
    const zone: Zone = cur.kind === "express"
      ? { id, name: "New express area", kind: "express", active: true, fee: 99, eta: "Within 2 hours", points: cur.points }
      : { id, name: "New delivery area", kind: "standard", active: true, fee: 0, eta: "", points: cur.points };
    live.current.setD({ ...live.current.d, zones: [...live.current.d.zones, zone] });
    setDraft(null);
    setSelected(id);
  };
  const finishRef = useRef(finish);
  finishRef.current = finish;

  // Map clicks: add a corner while drawing, otherwise drop a test pin and clear the selection.
  useEffect(() => {
    if (!mapApi) return;
    mapApi.map.doubleClickZoom.disable();
    const fn = (e: Leaflet.LeafletMouseEvent) => {
      const p: LatLng = [r6(e.latlng.lat), r6(e.latlng.lng)];
      const { draft: cur } = live.current;
      if (cur) live.current.setDraft({ ...cur, points: [...cur.points, p] });
      else { live.current.setSelected(null); live.current.setTest(p); }
    };
    mapApi.map.on("click", fn);
    return () => { mapApi.map.off("click", fn); };
  }, [mapApi]);

  // Draw everything again whenever something changes.
  useEffect(() => {
    if (!mapApi) return;
    const { L, map } = mapApi;
    layers.current?.remove();
    const g = L.layerGroup().addTo(map);
    layers.current = g;
    const stop = (e: Leaflet.LeafletEvent) => L.DomEvent.stopPropagation(e as Leaflet.LeafletMouseEvent);

    const zones = [...d.zones].sort((a, b) => (a.id === selected ? 1 : b.id === selected ? -1 : a.kind === b.kind ? 0 : a.kind === "standard" ? -1 : 1));
    for (const z of zones) {
      const c = ZONE_COLOR[z.kind], isSel = z.id === selected;
      const poly = L.polygon(z.points, { color: c, weight: isSel ? 3 : 2, dashArray: z.active ? undefined : "6 6", fillColor: c, fillOpacity: !z.active ? 0.04 : isSel ? 0.28 : z.kind === "express" ? 0.2 : 0.1, interactive: !draft })
        .bindTooltip(`${z.kind === "express" ? "⚡ " : ""}${z.name}${z.active ? "" : " (off)"}`, { sticky: true })
        .on("click", (e) => { stop(e); setSelected(z.id); setTest(null); })
        .addTo(g);
      if (!isSel || draft) continue;
      // Corner handles: drag to move, double-click to remove.
      z.points.forEach((p, i) => {
        L.marker(p, { icon: dotIcon(L, "", 12, "lf-vertex"), draggable: true, keyboard: false })
          .on("drag", (e) => { const ll = (e.target as Leaflet.Marker).getLatLng(); const pts = [...z.points]; pts[i] = [ll.lat, ll.lng]; poly.setLatLngs(pts); })
          .on("dragend", (e) => { const ll = (e.target as Leaflet.Marker).getLatLng(); const pts = [...z.points]; pts[i] = [r6(ll.lat), r6(ll.lng)]; live.current.setD({ ...live.current.d, zones: live.current.d.zones.map((x) => (x.id === z.id ? { ...x, points: pts } : x)) }); })
          .on("dblclick", (e) => { stop(e); if (z.points.length > 3) live.current.setD({ ...live.current.d, zones: live.current.d.zones.map((x) => (x.id === z.id ? { ...x, points: z.points.filter((_, j) => j !== i) } : x)) }); })
          .on("click", stop)
          .bindTooltip("Drag to move · double-click to remove")
          .addTo(g);
        // "+" handle in the middle of each edge: click to add a corner there.
        const q = z.points[(i + 1) % z.points.length];
        const mid: LatLng = [r6((p[0] + q[0]) / 2), r6((p[1] + q[1]) / 2)];
        L.marker(mid, { icon: dotIcon(L, "+", 14, "lf-vertex lf-mid"), keyboard: false })
          .on("click", (e) => { stop(e); const pts = [...z.points]; pts.splice(i + 1, 0, mid); live.current.setD({ ...live.current.d, zones: live.current.d.zones.map((x) => (x.id === z.id ? { ...x, points: pts } : x)) }); })
          .bindTooltip("Click to add a corner")
          .addTo(g);
      });
    }

    if (draft) {
      const c = ZONE_COLOR[draft.kind];
      if (draft.points.length > 1) L.polyline(draft.points, { color: c, weight: 3, dashArray: "6 6", interactive: false }).addTo(g);
      draft.points.forEach((p, i) => {
        L.marker(p, { icon: dotIcon(L, "", 12, `lf-vertex${i === 0 ? " first" : ""}`), keyboard: false })
          .on("click", (e) => { stop(e); if (i === 0) finishRef.current(); })
          .bindTooltip(i === 0 ? (draft.points.length >= 3 ? "Click to finish the area" : "First corner") : `Corner ${i + 1}`)
          .addTo(g);
      });
    }

    // Store pin: drag to move.
    L.marker([d.store.lat, d.store.lng], { icon: dotIcon(L, "🏬", 32, "lf-store"), draggable: true, keyboard: false })
      .on("dragend", (e) => { const ll = (e.target as Leaflet.Marker).getLatLng(); live.current.setD({ ...live.current.d, store: { lat: r6(ll.lat), lng: r6(ll.lng) } }); })
      .on("click", stop)
      .bindTooltip("Your store · drag to move the pin")
      .addTo(g);

    if (test) L.marker(test, { icon: dotIcon(L, "📍", 34, "lf-home", true), interactive: false }).addTo(g);

    if (!fitted.current) {
      const all = d.zones.flatMap((z) => z.points);
      if (all.length) map.fitBounds(L.latLngBounds(all), { padding: [20, 20] });
      fitted.current = true;
    }
  }, [mapApi, d.zones, d.store, selected, draft, test]); // eslint-disable-line react-hooks/exhaustive-deps

  const sel = d.zones.find((z) => z.id === selected);
  const cov = test ? coverage(test[0], test[1], d.zones) : null;

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
      <Card pad={false}>
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 p-3">
          {draft ? (
            <>
              <Badge tone={draft.kind === "express" ? "yellow" : "blue"} dot>Drawing {draft.kind === "express" ? "express" : "delivery"} area · {draft.points.length} corner{draft.points.length === 1 ? "" : "s"}</Badge>
              <span className="mr-auto text-xs text-slate-500">Click the map to add corners. Click the first (black) corner or Finish to close it.</span>
              <Button small onClick={() => setDraft({ ...draft, points: draft.points.slice(0, -1) })} disabled={!draft.points.length}><Undo2 className="size-3.5" />Undo</Button>
              <Button small onClick={() => setDraft(null)}><X className="size-3.5" />Cancel</Button>
              <Button small primary onClick={finish} disabled={draft.points.length < 3}>Finish area</Button>
            </>
          ) : (
            <>
              <Button small onClick={() => { setDraft({ kind: "standard", points: [] }); setSelected(null); setTest(null); }}><Plus className="size-3.5" />Draw delivery area</Button>
              <Button small onClick={() => { setDraft({ kind: "express", points: [] }); setSelected(null); setTest(null); }}><Zap className="size-3.5" />Draw express area</Button>
              <span className="ml-auto text-xs text-slate-500">{sel ? "Drag the white squares to reshape · click + to add a corner · double-click a corner to remove it" : "Click an area to edit it · click anywhere else to test a spot · drag 🏬 to move your store"}</span>
            </>
          )}
        </div>
        {/* Leaflet adds its own classes to the map element, so the drawing cursor goes on a wrapper. */}
        <div className={draft ? "lf-drawing" : ""}><div ref={el} className="relative z-0 h-[520px]" role="application" aria-label="Delivery areas map" /></div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-100 p-3 text-xs text-slate-600">
          <span className="flex items-center gap-1.5"><span className="size-3 rounded-sm border-2" style={{ borderColor: ZONE_COLOR.standard, background: `${ZONE_COLOR.standard}33` }} />Delivery area (normal fee, time slots)</span>
          <span className="flex items-center gap-1.5"><span className="size-3 rounded-sm border-2" style={{ borderColor: ZONE_COLOR.express, background: `${ZONE_COLOR.express}44` }} />Express area (express fee, fast)</span>
          <span className="flex items-center gap-1.5"><span className="h-0 w-4 border-t-2 border-dashed border-slate-400" />Switched off</span>
          {cov && (
            <span className="ml-auto flex items-center gap-1.5 font-semibold">
              <MapPin className="size-3.5 text-rose-500" />Test spot:{" "}
              {cov.deliverable ? <span className="text-emerald-700">delivers{cov.zone && ` (${cov.zone.name})`}{cov.express && ` · express ${rupees(cov.express.fee)}`}</span> : <span className="text-rose-700">not serviceable</span>}
            </span>
          )}
        </div>
      </Card>

      <Card title={`Areas (${d.zones.length})`}>
        {d.zones.length === 0 && <p className="text-sm text-rose-700">No areas — customers can only choose store pickup. Draw one on the map.</p>}
        <ul className="space-y-2">
          {d.zones.map((z) => (
            <li key={z.id} className={`rounded-lg border p-3 ${z.id === selected ? "border-slate-900 ring-1 ring-slate-900" : "border-slate-200"}`}>
              <div className="flex items-center gap-2">
                <span className="size-3 shrink-0 rounded-sm" style={{ background: ZONE_COLOR[z.kind] }} />
                <input aria-label="Area name" className="min-w-0 flex-1 rounded border border-transparent px-1 py-0.5 text-sm font-semibold hover:border-slate-300 focus:border-slate-900 focus:outline-none" value={z.name} onChange={(e) => setZone(z.id, { name: e.target.value })} />
                <button title="Edit shape on the map" onClick={() => { setSelected(z.id); setTest(null); mapApi?.map.fitBounds(z.points, { padding: [30, 30] }); }} className="rounded p-1 text-slate-500 hover:bg-slate-100"><Pencil className="size-3.5" /></button>
                <button title="Delete area" onClick={() => { if (confirm(`Delete “${z.name}”?`)) { setD({ ...d, zones: d.zones.filter((x) => x.id !== z.id) }); setSelected(null); } }} className="rounded p-1 text-slate-500 hover:bg-rose-50 hover:text-rose-600"><Trash2 className="size-3.5" /></button>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                <select aria-label="Area type" className="rounded border border-slate-300 px-1.5 py-1" value={z.kind} onChange={(e) => setZone(z.id, e.target.value === "express" ? { kind: "express", fee: z.fee || 99, eta: z.eta || "Within 2 hours" } : { kind: "standard" })}>
                  <option value="standard">Delivery area</option><option value="express">Express area</option>
                </select>
                <label className="flex items-center gap-1.5"><input type="checkbox" checked={z.active} onChange={(e) => setZone(z.id, { active: e.target.checked })} />On</label>
                <span className="text-slate-400">{z.points.length} corners</span>
              </div>
              {z.kind === "express" && (
                <div className="mt-2 grid grid-cols-[90px_1fr] gap-2">
                  <label className={label}>Fee (₹)<input className={`${field} mt-0.5 py-1`} inputMode="numeric" value={z.fee} onChange={(e) => setZone(z.id, { fee: Number(e.target.value.replace(/\D/g, "")) || 0 })} /></label>
                  <label className={label}>Delivery time shown<input className={`${field} mt-0.5 py-1`} value={z.eta} onChange={(e) => setZone(z.id, { eta: e.target.value })} placeholder="Within 2 hours" maxLength={40} /></label>
                </div>
              )}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-slate-500">Delivery areas use the delivery fee from Settings (free above the limit). Express areas charge their own fee and skip time slots.</p>
      </Card>
    </div>
  );
}

// ── Store hours & slots ──────────────────────────────────────────────────
function HoursCard({ d, setD }: { d: DeliverySettings; setD: (d: DeliverySettings) => void }) {
  const h = d.hours;
  const set = (patch: Partial<typeof h>) => setD({ ...d, hours: { ...h, ...patch } });
  const valid = toMinutes(h.close) > toMinutes(h.open);
  const slots = valid ? makeSlots(h) : [];
  const sel = (key: "slotMinutes" | "leadMinutes" | "daysAhead" | "expressLastOrderMinutes", opts: [number, string][]) => (
    <select className={`${field} mt-1`} value={h[key]} onChange={(e) => set({ [key]: Number(e.target.value) })}>
      {opts.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
    </select>
  );
  return (
    <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_340px]">
      <Card title="Store hours & time slots">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={label}>Opens at<input type="time" className={`${field} mt-1`} value={h.open} onChange={(e) => set({ open: e.target.value })} /></label>
          <label className={label}>Closes at<input type="time" className={`${field} mt-1`} value={h.close} onChange={(e) => set({ close: e.target.value })} /></label>
        </div>
        {!valid && <p className="mt-2 text-xs font-medium text-rose-700">Closing time must be after opening time.</p>}
        <p className={`${label} mt-4`}>Open on</p>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {DAYS.map((name, i) => {
            const on = h.days.includes(i);
            return <button key={name} type="button" onClick={() => set({ days: on ? h.days.filter((x) => x !== i) : [...h.days, i].sort() })} className={`rounded-lg border px-3 py-1.5 text-sm font-semibold ${on ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white text-slate-500"}`}>{name}</button>;
          })}
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className={label}>Slot length{sel("slotMinutes", [[60, "1 hour"], [90, "1½ hours"], [120, "2 hours"], [180, "3 hours"], [240, "4 hours"]])}</label>
          <label className={label}>First slot starts at least{sel("leadMinutes", [[0, "Right away"], [30, "30 min from now"], [60, "1 hour from now"], [120, "2 hours from now"], [240, "4 hours from now"]])}</label>
          <label className={label}>Show slots for{sel("daysAhead", [[1, "Today only"], [2, "Today & tomorrow"], [3, "3 days"], [7, "7 days"]])}</label>
          <label className={label}>Express orders stop{sel("expressLastOrderMinutes", [[0, "At closing time"], [30, "30 min before closing"], [60, "1 hour before closing"], [120, "2 hours before closing"]])}</label>
        </div>
      </Card>
      <Card title="What customers see now">
        <p className="text-sm"><b>{valid ? hoursText(h) : "—"}</b></p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Badge tone={valid && isOpenNow(h) ? "green" : "gray"} dot>{valid && isOpenNow(h) ? "Open now" : "Closed now"}</Badge>
          <Badge tone={valid && expressOpenNow(h) ? "yellow" : "gray"} dot>{valid && expressOpenNow(h) ? "Express taking orders" : `Express closed${valid ? ` (last order ${clock(toMinutes(h.close) - h.expressLastOrderMinutes)})` : ""}`}</Badge>
        </div>
        <p className="mt-3 text-xs font-medium text-slate-500">Delivery & pickup slots ({slots.length})</p>
        {slots.length ? (
          <ul className="mt-1 max-h-48 space-y-1 overflow-y-auto text-sm">{slots.map((s) => <li key={s} className="rounded bg-slate-50 px-2 py-1">{s}</li>)}</ul>
        ) : <p className="mt-1 text-sm text-amber-700">No slots right now — customers can&apos;t choose a time until the store opens.</p>}
      </Card>
    </div>
  );
}
