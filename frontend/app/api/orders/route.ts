import { after } from "next/server";
import { currentCustomer, json, normPhone } from "@/lib/server/auth";
import { deliver, queueOrderMessages } from "@/lib/server/whatsapp";
import { nextOrderId, readDb, updateDb, type DbOrder } from "@/lib/server/db";
import { STORES } from "@/lib/config";
import { priceOrder } from "@/lib/pricing";
import { coverage, expressOpenNow, makeSlots } from "@/lib/delivery";
import { distanceKm } from "@/lib/geo";

const PAYMENTS = { delivery: ["Cash on delivery", "UPI on delivery"], pickup: ["Pay at store"] };

// The logged-in customer's orders.
export async function GET() {
  const me = await currentCustomer();
  if (!me) return json({ error: "Please log in." }, 401);
  return json({ orders: (await readDb()).orders.filter((o) => o.customerId === me.id).reverse() });
}

// Place an order. Prices, stock and fees are taken from the server catalogue, not from the browser.
export async function POST(req: Request) {
  const me = await currentCustomer();
  if (!me) return json({ error: "Please log in to place your order." }, 401);
  const b = await req.json().catch(() => ({}));

  const mode: "delivery" | "pickup" = b.mode === "delivery" ? "delivery" : "pickup";
  const payment = String(b.payment ?? "");
  if (!PAYMENTS[mode].includes(payment)) return json({ error: "Please choose a payment method." }, 400);
  const a = b.address ?? {};
  const address = {
    name: String(a.name ?? "").trim().slice(0, 80), phone: normPhone(a.phone),
    line: String(a.line ?? "").trim().slice(0, 300), landmark: String(a.landmark ?? "").trim().slice(0, 120),
    pincode: String(a.pincode ?? "").replace(/\D/g, "").slice(0, 6),
  };
  if (!address.name) return json({ error: "Please enter your name." }, 400);
  if (!/^[6-9]\d{9}$/.test(address.phone)) return json({ error: "Please enter a valid 10-digit mobile number." }, 400);
  if (mode === "delivery" && (!address.line || !/^\d{6}$/.test(address.pincode)))
    return json({ error: "Please enter your full address and 6-digit pincode." }, 400);

  const speed: "standard" | "express" = mode === "delivery" && b.speed === "express" ? "express" : "standard";
  const lat = Number(b.lat), lng = Number(b.lng);
  const hasSpot = Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
  if (mode === "delivery" && !hasSpot) return json({ error: "Please set your delivery location on the map." }, 400);

  const lines: { id: string; qty: number }[] = Array.isArray(b.items) ? b.items : [];
  if (!lines.length || lines.length > 50) return json({ error: "Your cart is empty." }, 400);

  const result = await updateDb((db) => {
    // Delivery only inside the zones drawn by the admin; express only inside an express zone while it is taking orders.
    const clockNow = new Date();
    const cov = hasSpot ? coverage(lat, lng, db.delivery.zones) : null;
    if (mode === "delivery" && !cov?.deliverable) return { error: "Sorry, this location is outside our delivery area. Please choose store pickup or another address." };
    if (speed === "express" && !cov?.express) return { error: "Express delivery isn't available at this location. Please choose standard delivery." };
    if (speed === "express" && !expressOpenNow(db.delivery.hours, clockNow)) return { error: "Express delivery is closed for today. Please choose a delivery slot." };
    let slot = String(b.slot ?? "");
    if (speed === "express") slot = `Express · ${cov!.express!.eta || "as soon as possible"}`;
    else {
      // Accept slots shown up to 30 minutes ago, so a customer who took a while to check out isn't turned away.
      const valid = new Set([...makeSlots(db.delivery.hours, clockNow), ...makeSlots(db.delivery.hours, new Date(clockNow.getTime() - 30 * 60_000))]);
      if (!valid.has(slot)) return { error: "That time slot is no longer available. Please choose another slot." };
    }

    const items = [];
    for (const l of lines) {
      const p = db.products.find((x) => x.id === String(l.id) && x.published !== false);
      const qty = Math.floor(Number(l.qty));
      if (!p) return { error: "A product in your cart is no longer available. Please remove it and try again." };
      if (!p.inStock) return { error: `${p.name} is out of stock. Please remove it and try again.` };
      if (!(qty >= 1 && qty <= 10)) return { error: "Quantity must be between 1 and 10." };
      if (p.stock !== undefined && qty > p.stock) return { error: `Only ${p.stock} of ${p.name} left in stock. Please lower the quantity.` };
      items.push({ id: p.id, name: p.name, qty, price: p.price, emoji: p.emoji, image: p.image });
    }
    const subtotal = items.reduce((s, it) => s + it.price * it.qty, 0);
    const { deliveryFee, surcharge, surchargeLabel, total } = priceOrder(subtotal, mode, db.charges, speed === "express" ? cov!.express!.fee : undefined);
    const st = db.delivery.store;
    const store = STORES.find((s) => s.name === b.storeName) ?? STORES[0];
    const now = new Date().toISOString();
    const order: DbOrder = {
      id: nextOrderId(db), customerId: me.id, createdAt: now, items, subtotal, deliveryFee, surcharge, surchargeLabel: surcharge ? surchargeLabel : undefined, total,
      mode, speed: mode === "delivery" ? speed : undefined, zoneName: mode === "delivery" ? (speed === "express" ? cov!.express!.name : cov!.zone!.name) : undefined,
      slot: slot.slice(0, 60), payment, paymentStatus: "pending", status: "placed",
      address, storeName: store.name,
      lat: mode === "delivery" ? lat : undefined, lng: mode === "delivery" ? lng : undefined,
      distanceKm: mode === "delivery" ? Math.round(distanceKm(st.lat, st.lng, lat, lng) * 10) / 10 : undefined,
      mapLink: mode === "delivery" ? `https://maps.google.com/?q=${lat},${lng}` : undefined,
      history: [{ at: now, status: "placed", by: "customer" }],
    };
    // Take the ordered units out of live stock.
    for (const it of items) {
      const p = db.products.find((x) => x.id === it.id)!;
      if (p.stock !== undefined) { p.stock -= it.qty; p.inStock = p.stock > 0; }
    }
    db.orders.push(order);
    const notify = queueOrderMessages(db, order, "placed"); // owner alert with photos + customer confirmation
    const c = db.customers.find((x) => x.id === me.id);
    // Remember the address (and map spot) for next time; a pickup order doesn't replace a saved delivery address.
    if (c && (mode === "delivery" || !c.address)) c.address = mode === "delivery" ? { ...address, lat, lng } : address;
    return { order, notify };
  });

  if ("error" in result) return json({ error: result.error }, 400);
  after(() => deliver(result.notify));
  return json({ order: result.order }, 201);
}
