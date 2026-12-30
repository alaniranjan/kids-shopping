import { readDb } from "./db";
import { waConnected } from "./whatsapp";

/** True when new orders are sent to the owner on WhatsApp automatically. */
export async function autoWhatsApp() {
  const s = (await readDb()).whatsapp;
  return waConnected(s) && s.notifyOwner && s.ownerNumbers.length > 0;
}

// Delivery zones (active ones only) and store hours, for the shop.
export async function currentDelivery() {
  const d = (await readDb()).delivery;
  return { ...d, zones: d.zones.filter((z) => z.active) };
}

// Current delivery fee and surge settings.
export async function currentCharges() {
  return (await readDb()).charges;
}

// Products customers may see and buy.
export async function publishedProducts() {
  return (await readDb()).products.filter((p) => p.published !== false);
}
