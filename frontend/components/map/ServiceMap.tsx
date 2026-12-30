"use client";

// Customer map: shows where we deliver (blue) and where express delivery is offered (orange).
// Tap the map or drag the pin to choose a delivery spot.
import { useEffect, useRef } from "react";
import type * as Leaflet from "leaflet";
import type { DeliverySettings } from "@/lib/delivery";
import { dotIcon, useLeaflet, ZONE_COLOR } from "./useLeaflet";

type Props = {
  delivery: DeliverySettings;
  pin?: { lat: number; lng: number } | null;
  onPick?: (lat: number, lng: number) => void;
  /** Change this number to move the map to the pin (after GPS or search). */
  focus?: number;
  className?: string;
};

export default function ServiceMap({ delivery, pin, onPick, focus = 0, className = "h-72" }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const api = useLeaflet(el, [delivery.store.lat, delivery.store.lng], 12);
  const pick = useRef(onPick);
  pick.current = onPick;
  const layers = useRef<Leaflet.LayerGroup | null>(null);
  const marker = useRef<Leaflet.Marker | null>(null);

  // Zones and the store pin.
  useEffect(() => {
    if (!api) return;
    const { L, map } = api;
    layers.current?.remove();
    const g = L.layerGroup().addTo(map);
    layers.current = g;
    // Draw standard zones first so express zones sit on top.
    const zones = [...delivery.zones].sort((a, b) => (a.kind === b.kind ? 0 : a.kind === "standard" ? -1 : 1));
    const all: Leaflet.LatLngExpression[] = [];
    for (const z of zones) {
      const c = ZONE_COLOR[z.kind];
      L.polygon(z.points, { color: c, weight: 2, fillColor: c, fillOpacity: z.kind === "express" ? 0.22 : 0.12, interactive: true })
        .bindTooltip(z.kind === "express" ? `⚡ ${z.name}${z.eta ? ` · ${z.eta}` : ""}` : `${z.name}`, { sticky: true })
        .on("click", (e) => pick.current?.(e.latlng.lat, e.latlng.lng))
        .addTo(g);
      all.push(...z.points);
    }
    L.marker([delivery.store.lat, delivery.store.lng], { icon: dotIcon(L, "🏬", 32, "lf-store"), keyboard: false }).bindTooltip("Our store").addTo(g);
    if (all.length) map.fitBounds(L.latLngBounds(all as Leaflet.LatLngTuple[]), { padding: [16, 16] });
  }, [api, delivery]); // eslint-disable-line react-hooks/exhaustive-deps

  // Tapping anywhere on the map sets the spot.
  useEffect(() => {
    if (!api || !onPick) return;
    const fn = (e: Leaflet.LeafletMouseEvent) => pick.current?.(e.latlng.lat, e.latlng.lng);
    api.map.on("click", fn);
    return () => { api.map.off("click", fn); };
  }, [api, !!onPick]); // eslint-disable-line react-hooks/exhaustive-deps

  // The customer's pin.
  useEffect(() => {
    if (!api) return;
    const { L, map } = api;
    if (!pin) { marker.current?.remove(); marker.current = null; return; }
    if (!marker.current) {
      marker.current = L.marker([pin.lat, pin.lng], { icon: dotIcon(L, "📍", 36, "lf-home", true), draggable: !!onPick, autoPan: true })
        .on("dragend", (e) => { const p = (e.target as Leaflet.Marker).getLatLng(); pick.current?.(p.lat, p.lng); })
        .addTo(map);
    } else marker.current.setLatLng([pin.lat, pin.lng]);
  }, [api, pin?.lat, pin?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (api && pin && focus) api.map.setView([pin.lat, pin.lng], Math.max(api.map.getZoom(), 15));
  }, [api, focus]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={el} className={`relative z-0 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 ${className}`} role="application" aria-label="Map of our delivery areas" />;
}
