// Delivery zones (drawn on the map by the admin), store hours and time slots.
// Shared by the shop, the admin panel and the server so all three always agree.
import { STORES } from "./config";

export type LatLng = [number, number]; // [latitude, longitude]

export type Zone = {
  id: string;
  name: string; // e.g. "Yelahanka New Town"
  kind: "standard" | "express";
  active: boolean;
  fee: number; // express only: ₹ charged for express delivery (standard zones use the normal delivery fee)
  eta: string; // express only: shown to customers, e.g. "Within 2 hours"
  points: LatLng[]; // the polygon, at least 3 points
};

export type StoreHours = {
  open: string; // "10:00" (24-hour, India time)
  close: string; // "21:00"
  days: number[]; // open days, 0 = Sunday … 6 = Saturday
  slotMinutes: number; // length of one delivery / pickup slot
  leadMinutes: number; // earliest slot starts at least this long from now
  daysAhead: number; // how many days of slots to offer (1 = today only)
  expressLastOrderMinutes: number; // express orders stop this long before closing
};

export type DeliverySettings = { store: { lat: number; lng: number }; zones: Zone[]; hours: StoreHours };

/** A circle as a polygon, used for the starting zones. */
export function circle(lat: number, lng: number, km: number, sides = 24): LatLng[] {
  const pts: LatLng[] = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * 2 * Math.PI;
    const dLat = (km / 111.32) * Math.cos(a);
    const dLng = (km / (111.32 * Math.cos((lat * Math.PI) / 180))) * Math.sin(a);
    pts.push([round(lat + dLat), round(lng + dLng)]);
  }
  return pts;
}
const round = (n: number) => Math.round(n * 1e6) / 1e6;

const S = STORES[0];
export const DEFAULT_DELIVERY: DeliverySettings = {
  store: { lat: S.lat, lng: S.lng },
  zones: [
    { id: "z-standard", name: "Delivery area (5 km)", kind: "standard", active: true, fee: 0, eta: "", points: circle(S.lat, S.lng, 5) },
    { id: "z-express", name: "Express area (2 km)", kind: "express", active: true, fee: 99, eta: "Within 2 hours", points: circle(S.lat, S.lng, 2) },
  ],
  hours: { open: "10:00", close: "21:00", days: [0, 1, 2, 3, 4, 5, 6], slotMinutes: 120, leadMinutes: 60, daysAhead: 2, expressLastOrderMinutes: 60 },
};

/** Is the point inside the polygon? (ray casting; fine for city-sized areas) */
export function inPolygon([lat, lng]: LatLng, poly: LatLng[]) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [yi, xi] = poly[i], [yj, xj] = poly[j];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Which active zones cover this spot. Inside any zone = home delivery; inside an express zone = express too. */
export function coverage(lat: number, lng: number, zones: Zone[]) {
  const hit = zones.filter((z) => z.active && z.points.length >= 3 && inPolygon([lat, lng], z.points));
  const express = hit.filter((z) => z.kind === "express").sort((a, b) => a.fee - b.fee)[0] ?? null;
  const zone = hit.find((z) => z.kind === "standard") ?? express;
  return { deliverable: hit.length > 0, zone, express };
}

// ── Time, always in India time (UTC+5:30) whatever the server's clock zone ──
const IST = 330;
const istParts = (d: Date) => {
  const t = new Date(d.getTime() + IST * 60_000);
  return { day: t.getUTCDay(), minutes: t.getUTCHours() * 60 + t.getUTCMinutes(), date: t };
};
export const toMinutes = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + (m || 0); };
export function clock(min: number) {
  const h = Math.floor(min / 60) % 24, m = min % 60;
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "AM" : "PM"}`;
}
const DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Delivery / pickup slots from the store hours, e.g. "Today, 2 PM – 4 PM". */
export function makeSlots(h: StoreHours, now = new Date()) {
  const { minutes } = istParts(now);
  const open = toMinutes(h.open), close = toMinutes(h.close);
  const out: string[] = [];
  for (let d = 0; d < h.daysAhead; d++) {
    const date = istParts(new Date(now.getTime() + d * 86400_000)).date;
    if (!h.days.includes(date.getUTCDay())) continue;
    const name = d === 0 ? "Today" : d === 1 ? "Tomorrow" : `${DAY[date.getUTCDay()]} ${date.getUTCDate()} ${MONTH[date.getUTCMonth()]}`;
    for (let s = open; s + h.slotMinutes <= close; s += h.slotMinutes) {
      if (d === 0 && s < minutes + h.leadMinutes) continue;
      out.push(`${name}, ${clock(s)} – ${clock(s + h.slotMinutes)}`);
    }
  }
  return out;
}

export function isOpenNow(h: StoreHours, now = new Date()) {
  const { day, minutes } = istParts(now);
  return h.days.includes(day) && minutes >= toMinutes(h.open) && minutes < toMinutes(h.close);
}

/** Express orders are taken while the store is open, until the last-order time. */
export function expressOpenNow(h: StoreHours, now = new Date()) {
  const { day, minutes } = istParts(now);
  return h.days.includes(day) && minutes >= toMinutes(h.open) && minutes < toMinutes(h.close) - h.expressLastOrderMinutes;
}

export function hoursText(h: StoreHours) {
  const days = h.days.length === 7 ? "every day" : [...h.days].sort().map((d) => DAY[d]).join(", ");
  return `${clock(toMinutes(h.open))} – ${clock(toMinutes(h.close))}, ${days}`;
}

// ── Checking what the admin sends ──
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
export function cleanDelivery(b: Partial<DeliverySettings>, cur: DeliverySettings): DeliverySettings | { error: string } {
  const store = b.store ?? cur.store;
  if (!(Math.abs(store.lat) <= 90 && Math.abs(store.lng) <= 180)) return { error: "The store pin is not a valid location." };
  const zones: Zone[] = [];
  for (const z of Array.isArray(b.zones) ? b.zones : cur.zones) {
    const name = String(z.name ?? "").trim().slice(0, 60);
    const points = (Array.isArray(z.points) ? z.points : []).filter((p) => Array.isArray(p) && Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180).map((p) => [round(Number(p[0])), round(Number(p[1]))] as LatLng);
    if (!name) return { error: "Every zone needs a name." };
    if (points.length < 3) return { error: `“${name}” needs at least 3 points on the map.` };
    if (points.length > 200) return { error: `“${name}” has too many points (200 max).` };
    const fee = Math.round(Number(z.fee) || 0);
    if (z.kind === "express" && !(fee >= 0 && fee <= 10000)) return { error: `Express fee for “${name}” must be between ₹0 and ₹10,000.` };
    zones.push({ id: String(z.id || `z-${Date.now().toString(36)}${zones.length}`).slice(0, 40), name, kind: z.kind === "express" ? "express" : "standard", active: z.active !== false, fee: z.kind === "express" ? fee : 0, eta: String(z.eta ?? "").trim().slice(0, 40), points });
  }
  if (zones.length > 30) return { error: "Up to 30 zones." };
  const h = { ...cur.hours, ...(b.hours ?? {}) };
  if (!TIME.test(h.open) || !TIME.test(h.close)) return { error: "Opening and closing times must look like 10:00." };
  if (toMinutes(h.close) <= toMinutes(h.open)) return { error: "Closing time must be after opening time." };
  const days = [...new Set((h.days ?? []).map(Number).filter((d) => d >= 0 && d <= 6))];
  if (!days.length) return { error: "Choose at least one open day." };
  const num = (v: unknown, lo: number, hi: number, label: string) => { const n = Math.round(Number(v)); return n >= lo && n <= hi ? n : `${label} must be between ${lo} and ${hi}.`; };
  const slotMinutes = num(h.slotMinutes, 30, 480, "Slot length (minutes)"), leadMinutes = num(h.leadMinutes, 0, 1440, "Preparation time (minutes)");
  const daysAhead = num(h.daysAhead, 1, 14, "Days of slots"), expressLastOrderMinutes = num(h.expressLastOrderMinutes, 0, 600, "Express last order (minutes)");
  for (const v of [slotMinutes, leadMinutes, daysAhead, expressLastOrderMinutes]) if (typeof v === "string") return { error: v };
  if ((slotMinutes as number) > toMinutes(h.close) - toMinutes(h.open)) return { error: "A slot can't be longer than the store is open." };
  return {
    store: { lat: round(Number(store.lat)), lng: round(Number(store.lng)) }, zones,
    hours: { open: h.open, close: h.close, days: days.sort(), slotMinutes: slotMinutes as number, leadMinutes: leadMinutes as number, daysAhead: daysAhead as number, expressLastOrderMinutes: expressLastOrderMinutes as number },
  };
}
