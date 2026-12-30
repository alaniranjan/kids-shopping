"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { CircleAlert, CircleCheck, Clock, Crosshair, Loader2, MapPin, Search, Store, X, Zap } from "lucide-react";
import { rupees } from "@/lib/catalog";
import { STORES } from "@/lib/config";
import { checkSpot, type DeliveryCheck } from "@/lib/geo";
import { expressOpenNow, hoursText } from "@/lib/delivery";
import { useDelivery } from "@/lib/catalog-context";
import { useStore } from "@/lib/store";

const ServiceMap = dynamic(() => import("@/components/map/ServiceMap"), { ssr: false, loading: () => <div className="h-72 animate-pulse rounded-2xl bg-slate-100" /> });

type Place = { display_name: string; lat: string; lon: string };

export default function LocationModal() {
  const { locationOpen, openLocation, location, setLocation, address } = useStore();
  const delivery = useDelivery();
  const [draft, setDraft] = useState<DeliveryCheck | null>(null);
  const [focus, setFocus] = useState(0);
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState("");
  const [places, setPlaces] = useState<Place[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!locationOpen) return;
    setError(null);
    setPlaces(null);
    setDraft(location);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && openLocation(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [locationOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!locationOpen) return null;

  const spot = (lat: number, lng: number, label: string, method: DeliveryCheck["method"], move = false) => {
    setDraft(checkSpot(lat, lng, label, method, delivery));
    if (move) setFocus((f) => f + 1);
  };

  const detect = () => {
    setError(null);
    if (!navigator.geolocation) return setError("Your browser can't share location. Search for your area or tap the map.");
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => { setBusy(false); spot(pos.coords.latitude, pos.coords.longitude, "Current location", "gps", true); },
      (err) => {
        setBusy(false);
        setError(err.code === err.PERMISSION_DENIED ? "Location permission was blocked. Search for your area or tap the map instead." : "We couldn't get your location. Search for your area or tap the map.");
      },
      { enableHighAccuracy: true, timeout: 15000 }
    );
  };

  // Place search uses OpenStreetMap's free search (Nominatim), close to our store first.
  const search = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = q.trim();
    if (text.length < 3) return setError("Type at least 3 letters of your area, street or landmark.");
    setError(null); setBusy(true);
    try {
      const { lat, lng } = delivery.store;
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=in&accept-language=en&viewbox=${lng - 0.25},${lat + 0.25},${lng + 0.25},${lat - 0.25}&q=${encodeURIComponent(text)}`;
      const res = await fetch(url, { headers: { Accept: "application/json" } });
      const list: Place[] = res.ok ? await res.json() : [];
      setPlaces(list);
      if (!list.length) setError("No place found. Try a nearby landmark, or tap the map.");
    } catch {
      setError("Search isn't working right now. Please tap the map to set your spot.");
    } finally { setBusy(false); }
  };

  const express = delivery.zones.filter((z) => z.kind === "express");
  const expressOpen = expressOpenNow(delivery.hours);
  const confirm = () => { if (draft) setLocation(draft); openLocation(false); };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink/50 p-4 backdrop-blur-sm" onClick={() => openLocation(false)}>
      <div role="dialog" aria-modal="true" aria-label="Choose delivery location" onClick={(e) => e.stopPropagation()} className="animate-pop w-full max-w-2xl rounded-3xl bg-white p-5 shadow-2xl sm:p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold">Where should we deliver?</h2>
          <button onClick={() => openLocation(false)} className="rounded-full p-1.5 hover:bg-slate-100" aria-label="Close"><X className="size-5" /></button>
        </div>
        <p className="mt-1 text-sm text-slate-500">We deliver only inside the coloured areas on the map. Store pickup is open to everyone.</p>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-bold text-slate-600">
          <span className="flex items-center gap-1.5"><span className="size-3 rounded-sm border-2 border-[#257de0] bg-[#257de0]/20" />Home delivery area</span>
          {express.length > 0 && <span className="flex items-center gap-1.5"><span className="size-3 rounded-sm border-2 border-[#e8590c] bg-[#e8590c]/30" />Express area{express[0].eta && ` · ${express[0].eta}`}</span>}
          <span className="flex items-center gap-1.5"><Clock className="size-3.5" />Open {hoursText(delivery.hours)}</span>
        </div>

        <div className="mt-3">
          <ServiceMap delivery={delivery} pin={draft} focus={focus} onPick={(lat, lng) => spot(lat, lng, "Pinned location", "map")} />
          <p className="mt-1.5 text-xs text-slate-500">Tap the map or drag the 📍 pin to your home.</p>
        </div>

        <div className="mt-3 grid gap-2 sm:grid-cols-[auto_1fr]">
          <button onClick={detect} disabled={busy} className="flex items-center justify-center gap-2 rounded-xl border-2 border-ocean bg-sky-50 px-4 py-2.5 text-sm font-extrabold text-ocean hover:bg-sky-100 disabled:opacity-60">
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Crosshair className="size-4" />}Use my current location
          </button>
          <form onSubmit={search} className="flex gap-2">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search area, street or landmark" aria-label="Search your area" className="min-w-0 flex-1 rounded-xl border-2 border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-ocean" />
            <button className="rounded-xl bg-sun px-4 font-extrabold hover:bg-sun-dark" aria-label="Search"><Search className="size-4" /></button>
          </form>
        </div>
        {places && places.length > 0 && (
          <ul className="mt-2 max-h-40 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 text-sm">
            {places.map((p) => (
              <li key={`${p.lat},${p.lon}`}>
                <button onClick={() => { spot(Number(p.lat), Number(p.lon), p.display_name.split(",")[0], "search", true); setPlaces(null); }} className="flex w-full gap-2 px-3 py-2 text-left hover:bg-slate-50">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-coral" /><span className="line-clamp-2">{p.display_name}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {address?.lat !== undefined && address.lng !== undefined && (
          <button onClick={() => spot(address.lat!, address.lng!, address.line.split(",")[0] || "Saved address", "saved", true)} className="mt-2 flex w-full items-start gap-2 rounded-xl border border-slate-200 p-2.5 text-left text-sm hover:border-ocean">
            <MapPin className="mt-0.5 size-4 shrink-0 text-coral" /><span><b>Saved address:</b> {address.line}{address.pincode && `, ${address.pincode}`}</span>
          </button>
        )}

        {error && <p className="mt-3 flex gap-2 text-sm font-semibold text-coral"><CircleAlert className="size-4 shrink-0" />{error}</p>}

        {draft && (
          <div className={`mt-4 rounded-2xl p-4 text-sm ${draft.deliverable ? "bg-emerald-50" : "bg-rose-50"}`}>
            {draft.deliverable ? (
              <>
                <p className="flex gap-2 font-bold text-emerald-700"><CircleCheck className="size-5 shrink-0" />Yay! We deliver here{draft.zoneName && ` — ${draft.zoneName}`} · {draft.distanceKm} km from our store.</p>
                {draft.express && (
                  <p className="mt-1.5 flex gap-2 font-bold text-[#c2410c]"><Zap className="size-5 shrink-0" />
                    Express delivery available{draft.express.eta && `: ${draft.express.eta.toLowerCase()}`} for {rupees(draft.express.fee)}{!expressOpen && " (when the store is open)"}.
                  </p>
                )}
              </>
            ) : (
              <p className="flex gap-2 font-bold text-coral"><CircleAlert className="size-5 shrink-0" />
                <span>Sorry, this area is not serviceable yet. You can still order and pick up from our store.</span>
              </p>
            )}
            <button onClick={confirm} className="mt-3 w-full rounded-xl bg-ink py-2.5 font-extrabold text-white">
              {draft.deliverable ? "Confirm this location" : "Continue with store pickup"}
            </button>
          </div>
        )}

        <div className="mt-4 border-t border-slate-100 pt-3">
          {STORES.map((s) => <p key={s.id} className="flex gap-2 text-sm text-slate-600"><Store className="size-4 shrink-0 text-ocean" />{s.address}</p>)}
        </div>
      </div>
    </div>
  );
}
