"use client";

import { useEffect, useState, type RefObject } from "react";
import type * as Leaflet from "leaflet";
import "leaflet/dist/leaflet.css";

export type LeafletApi = { L: typeof Leaflet; map: Leaflet.Map };

export const ZONE_COLOR = { standard: "#257de0", express: "#e8590c" } as const;

/** Create a Leaflet map (OpenStreetMap tiles) inside `el`. Loads Leaflet only in the browser. */
export function useLeaflet(el: RefObject<HTMLDivElement | null>, center: [number, number], zoom = 13) {
  const [api, setApi] = useState<LeafletApi | null>(null);
  useEffect(() => {
    let map: Leaflet.Map | undefined;
    let dead = false;
    import("leaflet").then((mod) => {
      const L = ((mod as unknown as { default?: typeof Leaflet }).default ?? mod) as typeof Leaflet;
      if (dead || !el.current) return;
      map = L.map(el.current, { center, zoom, zoomControl: true, attributionControl: true });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
      }).addTo(map);
      setApi({ L, map });
    });
    return () => { dead = true; map?.remove(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return api;
}

/** Small round map markers made of HTML, so no image files are needed. */
export function dotIcon(L: typeof Leaflet, html: string, size = 30, className = "", bottom = false) {
  return L.divIcon({ html, className: `lf-pin ${className}`, iconSize: [size, size], iconAnchor: [size / 2, bottom ? size : size / 2] });
}
