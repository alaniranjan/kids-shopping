// Order charges, configured by the admin in Settings. Used by both the shop (to show totals)
// and the server (to charge them), so the two always agree.
import { SHOP } from "./config";

export type Charges = {
  deliveryFee: number; // ₹ for home delivery
  freeDeliveryAbove: number; // delivery is free at or above this subtotal (0 = never free)
  surge: {
    enabled: boolean;
    label: string; // shown to customers, e.g. "Surge charge" or "Festival rush fee"
    type: "flat" | "percent"; // a fixed ₹ amount, or a % of the subtotal
    value: number;
    appliesTo: "delivery" | "all"; // only home delivery orders, or every order
    minOrder: number; // only for subtotals at or above this (0 = every order)
  };
};

export const DEFAULT_CHARGES: Charges = {
  deliveryFee: SHOP.deliveryFee,
  freeDeliveryAbove: SHOP.freeDeliveryAbove,
  surge: { enabled: false, label: "Surge charge", type: "flat", value: 0, appliesTo: "delivery", minOrder: 0 },
};

/** expressFee: pass the zone's express fee for express delivery (it is never made free). */
export function priceOrder(subtotal: number, mode: "delivery" | "pickup", c: Charges, expressFee?: number) {
  const deliveryFee = mode === "pickup" || subtotal === 0 ? 0 : expressFee !== undefined ? expressFee : c.freeDeliveryAbove > 0 && subtotal >= c.freeDeliveryAbove ? 0 : c.deliveryFee;
  const s = c.surge;
  const applies = s.enabled && subtotal > 0 && s.value > 0 && (s.appliesTo === "all" || mode === "delivery") && subtotal >= s.minOrder;
  const surcharge = applies ? Math.round(s.type === "percent" ? (subtotal * s.value) / 100 : s.value) : 0;
  return { deliveryFee, surcharge, surchargeLabel: s.label, total: subtotal + deliveryFee + surcharge };
}

// Check charges sent by the admin form.
export function cleanCharges(b: Partial<Charges> & { surge?: Partial<Charges["surge"]> }, current: Charges): Charges | { error: string } {
  const num = (v: unknown, d: number) => (v === undefined || v === "" ? d : Number(v));
  const deliveryFee = Math.round(num(b.deliveryFee, current.deliveryFee));
  const freeDeliveryAbove = Math.round(num(b.freeDeliveryAbove, current.freeDeliveryAbove));
  const s = { ...current.surge, ...(b.surge ?? {}) };
  const value = num(s.value, 0), minOrder = Math.round(num(s.minOrder, 0));
  if (!(deliveryFee >= 0 && deliveryFee <= 10000)) return { error: "Delivery fee must be between ₹0 and ₹10,000." };
  if (!(freeDeliveryAbove >= 0)) return { error: "Free delivery limit must be ₹0 or more." };
  if (!["flat", "percent"].includes(s.type)) return { error: "Choose a fixed amount or a percentage." };
  if (!(value >= 0 && value <= (s.type === "percent" ? 100 : 10000))) return { error: s.type === "percent" ? "Surge % must be between 0 and 100." : "Surge amount must be between ₹0 and ₹10,000." };
  if (!(minOrder >= 0)) return { error: "Minimum order must be ₹0 or more." };
  return {
    deliveryFee, freeDeliveryAbove,
    surge: { enabled: !!s.enabled, label: String(s.label ?? "").trim().slice(0, 40) || "Surge charge", type: s.type, value: s.type === "percent" ? Math.round(value * 10) / 10 : Math.round(value), appliesTo: s.appliesTo === "all" ? "all" : "delivery", minOrder },
  };
}
