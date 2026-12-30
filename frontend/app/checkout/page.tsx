"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Banknote, Bike, CalendarClock, CircleAlert, CircleCheck, MapPin, MessageCircle, QrCode, Store, Zap } from "lucide-react";
import { rupees } from "@/lib/catalog";
import { SHOP, STORES } from "@/lib/config";
import { useStore, type Address } from "@/lib/store";
import { api, useAuth, type ServerOrder } from "@/lib/auth-client";
import { useAutoWhatsApp, useCharges, useDelivery } from "@/lib/catalog-context";
import { expressOpenNow, hoursText, makeSlots, type StoreHours } from "@/lib/delivery";
import { priceOrder } from "@/lib/pricing";
import OrderSummary from "@/components/OrderSummary";
import { Breadcrumb, EmptyState, ProductImage } from "@/components/ui";

// Slots come from the store hours set in the admin panel (refreshed every minute).
function useSlots(hours: StoreHours) {
  const [tick, setTick] = useState(0);
  useEffect(() => { const t = setInterval(() => setTick((n) => n + 1), 60_000); return () => clearInterval(t); }, []);
  return useMemo(() => makeSlots(hours), [hours, tick]); // eslint-disable-line react-hooks/exhaustive-deps
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl bg-white p-6 shadow-sm">
      <h2 className="flex items-center gap-3 font-display text-xl font-semibold">
        <span className="grid size-8 place-items-center rounded-full bg-ink text-sm text-white">{n}</span>{title}
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Choice({ active, disabled, onClick, icon, title, sub }: { active: boolean; disabled?: boolean; onClick: () => void; icon: React.ReactNode; title: string; sub: string }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`flex items-start gap-3 rounded-2xl border-2 p-4 text-left transition ${active ? "border-ocean bg-sky-50" : "border-slate-200 hover:border-slate-300"} disabled:cursor-not-allowed disabled:opacity-50`}
    >
      <span className={`mt-0.5 ${active ? "text-ocean" : "text-slate-400"}`}>{icon}</span>
      <span><b className="block">{title}</b><span className="text-sm text-slate-500">{sub}</span></span>
    </button>
  );
}

const input = "w-full rounded-xl border-2 border-slate-200 px-4 py-2.5 outline-none focus:border-ocean";

export default function CheckoutPage() {
  const router = useRouter();
  const { cartItems, subtotal, deliveryFee, location, openLocation, address: localSaved, saveAddress, clearCart, ready } = useStore();
  const { customer, ready: authReady, refresh } = useAuth();
  const saved = customer?.address ?? localSaved ?? (customer ? { name: customer.name, phone: customer.phone, line: "", landmark: "", pincode: "" } : null);
  const [busy, setBusy] = useState(false);
  const charges = useCharges();
  const delivery = useDelivery();
  const autoWa = useAutoWhatsApp(); // the server sends the WhatsApp messages itself
  const slots = useSlots(delivery.hours);
  const canDeliver = !!location?.deliverable;
  const expressOpen = expressOpenNow(delivery.hours);
  const canExpress = canDeliver && !!location?.express && expressOpen;

  const [mode, setMode] = useState<"delivery" | "pickup">("pickup");
  const [speed, setSpeed] = useState<"standard" | "express">("standard");
  const express = mode === "delivery" && speed === "express" && canExpress;
  const [slot, setSlot] = useState("");
  const [payment, setPayment] = useState("Cash on delivery");
  const [addr, setAddr] = useState<Address>({ name: "", phone: "", line: "", landmark: "", pincode: "" });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { if (saved) setAddr(saved); }, [customer, localSaved]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setMode(canDeliver ? "delivery" : "pickup"); }, [canDeliver]);
  useEffect(() => { setSlot((s) => (slots.includes(s) ? s : slots[0] ?? "")); }, [slots]);
  useEffect(() => { if (!canExpress) setSpeed("standard"); }, [canExpress]);
  useEffect(() => { setPayment(mode === "delivery" ? "Cash on delivery" : "Pay at store"); }, [mode]);

  if (!ready || !authReady) return <div className="min-h-[50vh]" />;
  if (cartItems.length === 0) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10">
        <EmptyState emoji="🛒" title="Nothing to check out" text="Your cart is empty." action={<Link href="/products" className="rounded-full bg-sun px-6 py-3 font-extrabold">Shop toys</Link>} />
      </div>
    );
  }

  const store = location?.store ?? STORES[0];
  const payments = mode === "delivery"
    ? [["Cash on delivery", <Banknote key="c" className="size-5" />, "Pay cash when the toys arrive"], ["UPI on delivery", <QrCode key="u" className="size-5" />, "Scan & pay at your door"]]
    : [["Pay at store", <Store key="s" className="size-5" />, "Cash or UPI when you collect"]];

  const placeOrder = async () => {
    setError(null);
    if (!customer) return router.push("/login?next=/checkout");
    if (!addr.name.trim()) return setError("Please enter your name.");
    if (!/^[6-9]\d{9}$/.test(addr.phone.replace(/\D/g, "").slice(-10))) return setError("Please enter a valid 10-digit mobile number.");
    if (!express && !slot) return setError("No time slots are open right now. Please try again later or message the store.");
    if (mode === "delivery") {
      if (!canDeliver || !location) return setError("Please set your delivery location on the map. We deliver only inside our delivery areas.");
      if (!addr.line.trim()) return setError("Please enter your full address.");
      if (!/^\d{6}$/.test(addr.pincode)) return setError("Please enter a valid 6-digit pincode.");
    }

    // Open the WhatsApp tab now (browsers block pop-ups opened after waiting), then fill it in.
    const wa = autoWa ? null : window.open("", "_blank");
    setBusy(true);
    let order: ServerOrder;
    try {
      ({ order } = await api<{ order: ServerOrder }>("/api/orders", {
        items: cartItems.map((l) => ({ id: l.product.id, qty: l.qty })),
        mode, speed: express ? "express" : "standard", slot, payment, storeName: store.name,
        address: addr, lat: mode === "delivery" ? location?.lat : undefined, lng: mode === "delivery" ? location?.lng : undefined,
      }));
    } catch (e) {
      wa?.close();
      setBusy(false);
      return setError((e as Error).message);
    }
    const id = order.id;

    const lines = [
      `🧸 *New order ${id}*`,
      "",
      ...order.items.map((it, i) => `${i + 1}. ${it.name} (${it.id}) × ${it.qty} = ${rupees(it.price * it.qty)}`),
      "",
      `Subtotal: ${rupees(order.subtotal)}`,
      `${mode === "delivery" ? "Delivery" : "Pickup"}: ${order.deliveryFee ? rupees(order.deliveryFee) : "FREE"}`,
      ...(order.surcharge ? [`${order.surchargeLabel}: ${rupees(order.surcharge)}`] : []),
      `*Total: ${rupees(order.total)}*`,
      "",
      `Mode: ${mode === "delivery" ? (order.speed === "express" ? "⚡ Express delivery" : "Home delivery") : "Store pickup"}`,
      `${mode === "delivery" ? "Delivery slot" : "Pickup time"}: ${order.slot}`,
      `Payment: ${payment}`,
      "",
      `Name: ${addr.name}`,
      `Phone: ${addr.phone}`,
      ...(mode === "delivery"
        ? [
            `Address: ${addr.line}${addr.landmark ? `, near ${addr.landmark}` : ""}, ${addr.pincode}`,
            ...(order.zoneName ? [`Zone: ${order.zoneName}`] : []),
            ...(order.distanceKm !== undefined ? [`Distance from store: ${order.distanceKm} km`] : []),
            ...(order.mapLink ? [`Location: ${order.mapLink}`] : []),
          ]
        : [`Store: ${store.name}`]),
      "",
      "Please confirm stock and timing. Thank you!",
    ];

    saveAddress(mode === "delivery" && location ? { ...addr, lat: location.lat, lng: location.lng } : addr);
    clearCart();
    await refresh();
    if (!autoWa) {
      const waUrl = `https://wa.me/${SHOP.whatsapp}?text=${encodeURIComponent(lines.join("\n"))}`;
      if (wa) wa.location.href = waUrl; else window.open(waUrl, "_blank");
    }
    router.push(`/account?order=${id}`);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <Breadcrumb items={[{ label: "Cart", href: "/cart" }, { label: "Checkout" }]} />
      <h1 className="mt-3 font-display text-3xl font-semibold">Checkout</h1>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-5">
          <Step n={1} title="How would you like your toys?">
            <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl bg-slate-50 p-3 text-sm">
              <MapPin className="size-4 text-coral" />
              {location ? (
                location.deliverable ? (
                  <span className="flex items-center gap-1.5 font-bold text-emerald-700"><CircleCheck className="size-4" />We deliver to {location.label}{location.zoneName && ` (${location.zoneName})`} · {location.distanceKm} km from store</span>
                ) : (
                  <span className="flex items-center gap-1.5 font-bold text-coral"><CircleAlert className="size-4" />{location.label} is not serviceable — store pickup only</span>
                )
              ) : (
                <span className="font-semibold text-slate-600">Set your location on the map to see if we deliver to you</span>
              )}
              <button onClick={() => openLocation(true)} className="ml-auto font-extrabold text-ocean underline">{location ? "Change" : "Check now"}</button>
            </div>
            <div className={`grid gap-3 ${location?.express ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
              <Choice active={mode === "delivery" && !express} disabled={!canDeliver} onClick={() => { setMode("delivery"); setSpeed("standard"); }} icon={<Bike className="size-6" />} title="Home delivery" sub={canDeliver ? `${priceOrder(subtotal, "delivery", charges).deliveryFee ? rupees(deliveryFee) : "FREE"} · choose a slot` : "Only inside our delivery area"} />
              {location?.express && (
                <Choice active={express} disabled={!canExpress} onClick={() => { setMode("delivery"); setSpeed("express"); }} icon={<Zap className="size-6" />} title="Express delivery"
                  sub={canExpress ? `${rupees(location.express.fee)} · ${location.express.eta || "as soon as possible"}` : `Closed now · open ${hoursText(delivery.hours)}`} />
              )}
              <Choice active={mode === "pickup"} onClick={() => setMode("pickup")} icon={<Store className="size-6" />} title="Store pickup" sub="FREE · collect from our store" />
            </div>
          </Step>

          <Step n={2} title={mode === "delivery" ? "Delivery address" : "Your details"}>
            <div className="grid gap-3 sm:grid-cols-2">
              <input className={input} placeholder="Full name *" value={addr.name} onChange={(e) => setAddr({ ...addr, name: e.target.value })} autoComplete="name" />
              <input className={input} placeholder="Mobile number *" inputMode="tel" value={addr.phone} onChange={(e) => setAddr({ ...addr, phone: e.target.value })} autoComplete="tel" />
              {mode === "delivery" && (
                <>
                  <textarea className={`${input} sm:col-span-2`} rows={2} placeholder="House no., street, area *" value={addr.line} onChange={(e) => setAddr({ ...addr, line: e.target.value })} autoComplete="street-address" />
                  <input className={input} placeholder="Landmark (optional)" value={addr.landmark} onChange={(e) => setAddr({ ...addr, landmark: e.target.value })} />
                  <input className={input} placeholder="Pincode *" inputMode="numeric" maxLength={6} value={addr.pincode} onChange={(e) => setAddr({ ...addr, pincode: e.target.value.replace(/\D/g, "") })} autoComplete="postal-code" />
                </>
              )}
            </div>
            {mode === "pickup" && <p className="mt-3 flex gap-2 text-sm text-slate-600"><Store className="size-4 shrink-0 text-ocean" />Pick up from: <b>{store.address}</b></p>}
          </Step>

          <Step n={3} title={express ? "Express delivery" : mode === "delivery" ? "Choose a delivery slot" : "Choose a pickup time"}>
            {express ? (
              <p className="flex items-center gap-2 rounded-2xl bg-orange-50 p-4 text-sm font-bold text-[#c2410c]"><Zap className="size-5" />Your order goes out right after the store confirms it — {(location?.express?.eta || "as soon as possible").toLowerCase()}.</p>
            ) : slots.length === 0 ? (
              <p className="rounded-2xl bg-amber-50 p-4 text-sm font-bold text-amber-800">No slots are open right now. The store is open {hoursText(delivery.hours)}.</p>
            ) : (
            <div className="flex flex-wrap gap-2">
              {slots.map((s) => (
                <button key={s} onClick={() => setSlot(s)} className={`flex items-center gap-2 rounded-full border-2 px-4 py-2 text-sm font-bold ${slot === s ? "border-ocean bg-sky-50 text-ocean" : "border-slate-200 hover:border-slate-300"}`}>
                  <CalendarClock className="size-4" />{s}
                </button>
              ))}
            </div>
            )}
            <p className="mt-3 text-xs text-slate-500">Store hours: {hoursText(delivery.hours)}. We&apos;ll confirm the exact time on WhatsApp.</p>
          </Step>

          <Step n={4} title="Payment method">
            <div className="grid gap-3 sm:grid-cols-2">
              {payments.map(([label, icon, sub]) => (
                <Choice key={label as string} active={payment === label} onClick={() => setPayment(label as string)} icon={icon} title={label as string} sub={sub as string} />
              ))}
            </div>
            <p className="mt-3 text-xs text-slate-500">Online card / UPI payment is coming soon.</p>
          </Step>
        </div>

        <div className="space-y-4 lg:sticky lg:top-44 lg:self-start">
          <div className="rounded-3xl bg-white p-5 shadow-sm">
            <h2 className="mb-3 text-sm font-extrabold">{cartItems.length} item{cartItems.length > 1 && "s"} in your order</h2>
            <ul className="max-h-56 space-y-3 overflow-y-auto pr-1">
              {cartItems.map(({ product: p, qty }) => (
                <li key={p.id} className="flex items-center gap-3 text-sm">
                  <span className="size-12 shrink-0 overflow-hidden rounded-xl"><ProductImage product={p} size="sm" /></span>
                  <span className="line-clamp-2 flex-1 font-semibold">{p.name} <span className="text-slate-400">× {qty}</span></span>
                  <b>{rupees(p.price * qty)}</b>
                </li>
              ))}
            </ul>
          </div>
          <OrderSummary pickup={mode === "pickup"} expressFee={express ? location?.express?.fee : undefined}>
            {error && <p className="mt-4 flex gap-2 rounded-xl bg-rose-50 p-3 text-sm font-semibold text-coral"><CircleAlert className="size-4 shrink-0" />{error}</p>}
            {customer ? (
              <button onClick={placeOrder} disabled={busy} className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-mint py-3.5 font-extrabold text-white hover:brightness-110 disabled:opacity-60">
                <MessageCircle className="size-5" /> {busy ? "Placing order…" : "Place order"}
              </button>
            ) : (
              <Link href="/login?next=/checkout" className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-ocean py-3.5 font-extrabold text-white hover:brightness-110">
                Log in to place your order
              </Link>
            )}
            <p className="mt-2 text-center text-xs text-slate-500">{autoWa ? `Your order is saved and sent to ${SHOP.name}. You'll get a WhatsApp message with live tracking.` : `Your order is saved to your account and sent to ${SHOP.name} on WhatsApp to confirm.`}</p>
          </OrderSummary>
        </div>
      </div>
    </div>
  );
}
