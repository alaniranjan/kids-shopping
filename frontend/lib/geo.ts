import { STORES, type Store } from "./config";
import { coverage, type DeliverySettings } from "./delivery";

export function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export type DeliveryCheck = {
  method: "gps" | "search" | "map" | "saved";
  label: string; // shown in the header, e.g. "Current location" or "Kogilu Layout"
  lat: number;
  lng: number;
  store: Store;
  deliverable: boolean; // inside a delivery zone drawn by the admin
  zoneName?: string;
  express: { name: string; fee: number; eta: string } | null; // inside an express zone
  distanceKm: number;
};

/** Check a spot against the admin's delivery zones. */
export function checkSpot(lat: number, lng: number, label: string, method: DeliveryCheck["method"], d: DeliverySettings): DeliveryCheck {
  const cov = coverage(lat, lng, d.zones);
  return {
    method, label: label.slice(0, 40), lat, lng, store: STORES[0],
    deliverable: cov.deliverable, zoneName: cov.zone?.name,
    express: cov.express ? { name: cov.express.name, fee: cov.express.fee, eta: cov.express.eta } : null,
    distanceKm: Math.round(distanceKm(d.store.lat, d.store.lng, lat, lng) * 10) / 10,
  };
}
