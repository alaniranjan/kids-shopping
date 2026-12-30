"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Check, CircleCheck, CircleX, Heart, LogOut, MapPin, MessageCircle, Package, RotateCcw, User } from "lucide-react";
import { findById, rupees } from "@/lib/catalog";
import { useAutoWhatsApp, useCatalog } from "@/lib/catalog-context";
import { SHOP } from "@/lib/config";
import { useStore } from "@/lib/store";
import { api, useAuth, type ServerOrder as Order } from "@/lib/auth-client";
import { CANCEL_REASONS, canCancel, canRequestReturn, KIND_LABEL, RETURN_DAYS, RETURN_REASONS, RETURN_STATUS_LABEL, returnDeadline, returnable, type ReturnKind } from "@/lib/returns";
import { Breadcrumb, EmptyState } from "@/components/ui";

const STEP_IDS = ["placed", "confirmed", "packed", "ready", "completed"] as const;
const stepTime = (iso?: string) => (iso ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "");

function Tracking({ order }: { order: Order }) {
  const steps = ["Order sent", "Confirmed by store", "Packed", order.mode === "delivery" ? "Out for delivery" : "Ready for pickup", order.mode === "delivery" ? "Delivered" : "Collected"];
  // Steps reached so far, from the status the store sets in the admin panel.
  const done = { placed: 1, confirmed: 2, packed: 3, ready: 4, completed: 5, cancelled: 0 }[order.status];
  // When the store reached each step (latest time, if it was set more than once).
  const at = STEP_IDS.map((s) => [...order.history].reverse().find((h) => h.status === s)?.at);
  if (order.status === "cancelled")
    return (
      <p className="mt-5 flex items-start gap-2 rounded-xl bg-rose-50 p-3 text-sm font-bold text-coral"><CircleX className="size-5 shrink-0" />
        <span>{order.cancelledBy === "customer" ? "You cancelled this order." : "The store cancelled this order."}{order.cancelReason && <span className="block font-semibold text-rose-700">Reason: {order.cancelReason}</span>}
          {order.paymentStatus === "paid" && <span className="block font-semibold text-rose-700">Your payment will be refunded by the store.</span>}</span>
      </p>
    );
  return (
    <div className="mt-5">
      <p className="mb-4 text-sm font-bold">
        Status: <span className={done === 5 ? "text-emerald-600" : "text-ocean"}>{steps[done - 1]}</span>
        {at[done - 1] && <span className="font-semibold text-slate-400"> · {stepTime(at[done - 1])}</span>}
      </p>
      <ol className="flex items-start">
        {steps.map((s, i) => (
          <li key={s} className="relative flex flex-1 flex-col items-center text-center">
            {i > 0 && <span className={`absolute right-1/2 top-3.5 h-1 w-full -translate-y-1/2 ${i < done ? "bg-mint" : "bg-slate-200"}`} />}
            <span className={`relative grid size-7 place-items-center rounded-full ${i < done ? "bg-mint text-white" : "border-2 border-slate-200 bg-white text-slate-300"}`}>
              <Check className="size-4" />
            </span>
            <span className={`mt-2 text-[11px] font-bold sm:text-xs ${i === done - 1 ? "text-ocean" : i < done ? "text-ink" : "text-slate-400"}`}>{s}</span>
            {i < done && at[i] && <span className="text-[10px] font-semibold text-slate-400 sm:text-[11px]">{stepTime(at[i])}</span>}
          </li>
        ))}
      </ol>
      <p className="mt-4 rounded-xl bg-sky-50 p-3 text-xs font-semibold text-sky-800">
        {order.status === "completed" ? "Thank you for shopping with us!" : "This updates as the store prepares your order. The store will also message you on WhatsApp."}
      </p>
    </div>
  );
}

// The product's current photo (it may have been changed in the admin), else the photo saved with the order, else its emoji.
function ItemPhoto({ item }: { item: Order["items"][number] }) {
  const products = useCatalog();
  const src = findById(products, item.id)?.image || item.image;
  return (
    <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl border border-slate-100 bg-slate-50 text-xl">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt="" className="size-full object-cover" loading="lazy" /> : item.emoji}
    </span>
  );
}

function OrderCard({ order, highlight }: { order: Order; highlight: boolean }) {
  const autoWa = useAutoWhatsApp();
  const [open, setOpen] = useState(highlight);
  const date = new Date(order.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
  return (
    <div className={`rounded-3xl bg-white p-5 shadow-sm ${highlight ? "ring-2 ring-mint" : ""}`}>
      {highlight && (
        <p className="mb-4 flex items-center gap-2 rounded-2xl bg-emerald-50 p-3 text-sm font-bold text-emerald-700">
          <CircleCheck className="size-5" /> {autoWa ? "Order placed! We've sent the details to your WhatsApp — this page also updates live." : <>Order placed and saved! If WhatsApp didn&apos;t open, tap &ldquo;Message store&rdquo; below.</>}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-display text-lg font-semibold">Order #{order.id}</p>
          <p className="text-xs text-slate-500">{date} · {order.mode === "delivery" ? "Home delivery" : "Store pickup"} · {order.slot}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-lg font-black">{rupees(order.total)}</span>
          <button onClick={() => setOpen(!open)} className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-extrabold hover:border-ocean">
            {open ? "Hide details" : "View details"}
          </button>
        </div>
      </div>
      <Tracking order={order} />
      <CancelOrder order={order} />
      <Returns order={order} />
      {open && (
        <div className="mt-5 grid gap-5 border-t border-slate-100 pt-5 md:grid-cols-2">
          <ul className="space-y-2 text-sm">
            {order.items.map((it) => (
              <li key={it.id} className="flex items-center gap-3">
                <ItemPhoto item={it} />
                <span className="flex-1">{it.name} <span className="text-slate-400">× {it.qty}</span></span>
                <b>{rupees(it.price * it.qty)}</b>
              </li>
            ))}
          </ul>
          <dl className="space-y-1.5 text-sm">
            <div className="flex justify-between"><dt className="text-slate-500">Subtotal</dt><dd>{rupees(order.subtotal)}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">{order.mode === "delivery" ? "Delivery" : "Pickup"}</dt><dd>{order.deliveryFee ? rupees(order.deliveryFee) : "FREE"}</dd></div>
            {!!order.surcharge && <div className="flex justify-between"><dt className="text-slate-500">{order.surchargeLabel}</dt><dd>{rupees(order.surcharge)}</dd></div>}
            <div className="flex justify-between font-black"><dt>Total</dt><dd>{rupees(order.total)}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Payment</dt><dd>{order.payment} · <b className={order.paymentStatus === "paid" ? "text-emerald-600" : "text-amber-600"}>{order.paymentStatus === "paid" ? "Paid" : order.paymentStatus === "refunded" ? "Refunded" : "Not paid yet"}</b></dd></div>
            <p className="pt-2 text-slate-600">{order.mode === "delivery" ? `${order.address.line}, ${order.address.pincode}` : order.storeName}</p>
            <a
              href={`https://wa.me/${SHOP.whatsapp}?text=${encodeURIComponent(`Hi Little Factory, about my order #${order.id}`)}`}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-flex items-center gap-2 rounded-full bg-mint px-4 py-2 text-xs font-extrabold text-white"
            >
              <MessageCircle className="size-4" /> Message store
            </a>
            <a href={`/invoice/${order.id}`} target="_blank" rel="noreferrer" className="ml-2 mt-2 inline-flex items-center gap-2 rounded-full border-2 border-slate-200 px-4 py-2 text-xs font-extrabold hover:border-ocean">
              View invoice
            </a>
          </dl>
        </div>
      )}
    </div>
  );
}

const pill = "inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-extrabold";

function CancelOrder({ order }: { order: Order }) {
  const { refresh } = useAuth();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!canCancel(order)) return null;
  const send = async () => {
    setBusy(true); setError("");
    try { await api(`/api/orders/${order.id}/cancel`, { reason }); await refresh(); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };
  if (!open) return (
    <div className="mt-3 flex justify-end">
      <button onClick={() => setOpen(true)} className={`${pill} border-2 border-slate-200 text-slate-600 hover:border-coral hover:text-coral`}><CircleX className="size-4" />Cancel order</button>
    </div>
  );
  return (
    <div className="mt-4 rounded-2xl border-2 border-rose-100 bg-rose-50/50 p-4">
      <p className="font-extrabold">Cancel order #{order.id}?</p>
      <p className="text-xs text-slate-500">You can cancel until the store packs your order. Please tell us why:</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {CANCEL_REASONS.map((r) => (
          <label key={r} className={`flex cursor-pointer items-center gap-2 rounded-xl border-2 bg-white px-3 py-2 text-sm font-semibold ${reason === r ? "border-coral" : "border-slate-100"}`}>
            <input type="radio" name={`cancel-${order.id}`} checked={reason === r} onChange={() => setReason(r)} className="accent-coral" />{r}
          </label>
        ))}
      </div>
      {error && <p className="mt-2 text-sm font-bold text-coral">{error}</p>}
      <div className="mt-3 flex flex-wrap justify-end gap-2">
        <button onClick={() => setOpen(false)} className={`${pill} border-2 border-slate-200`}>Keep my order</button>
        <button disabled={!reason || busy} onClick={send} className={`${pill} bg-coral text-white disabled:opacity-40`}>{busy ? "Cancelling…" : "Yes, cancel order"}</button>
      </div>
    </div>
  );
}

const RETURN_STEP = { requested: "bg-amber-100 text-amber-800", approved: "bg-sky-100 text-sky-800", completed: "bg-emerald-100 text-emerald-800", rejected: "bg-slate-100 text-slate-600" };
const RETURN_HELP = {
  requested: "We got your request. The store will contact you on WhatsApp soon.",
  approved: "Approved! Keep the item ready with its box — the store will arrange the pickup.",
  completed: "",
  rejected: "",
};

function Returns({ order }: { order: Order }) {
  const [open, setOpen] = useState(false);
  const list = order.returns ?? [];
  const end = returnDeadline(order);
  const allowed = canRequestReturn(order);
  if (order.status !== "completed") return null;
  return (
    <div className="mt-4 space-y-3">
      {list.map((r) => (
        <div key={r.id} className="rounded-2xl border-2 border-slate-100 p-4 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <RotateCcw className="size-4 text-ocean" /><b>{KIND_LABEL[r.kind]} {r.id}</b>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold ${RETURN_STEP[r.status]}`}>{RETURN_STATUS_LABEL[r.status]}</span>
          </div>
          <p className="mt-1 text-slate-600">{r.items.map((it) => `${it.name} × ${it.qty}`).join(", ")} · {r.reason}</p>
          <p className="mt-1 text-xs font-semibold text-slate-500">
            {r.status === "completed" ? (r.kind === "exchange" ? "Your replacement has been sent." : r.refundAmount ? `Refunded ${rupees(r.refundAmount)}.` : "Completed.") : r.status === "rejected" ? `Not accepted${r.adminNote ? `: ${r.adminNote}` : "."} Message the store if you have questions.` : RETURN_HELP[r.status]}
          </p>
        </div>
      ))}
      {open ? <ReturnForm order={order} close={() => setOpen(false)} /> : allowed ? (
        <div className="flex flex-wrap items-center justify-end gap-3">
          <span className="text-xs text-slate-500">Return or exchange until {end!.toLocaleDateString("en-IN", { dateStyle: "medium" })}</span>
          <button onClick={() => setOpen(true)} className={`${pill} border-2 border-ocean text-ocean hover:bg-sky-50`}><RotateCcw className="size-4" />Return or exchange</button>
        </div>
      ) : end && returnable(order).length > 0 && Date.now() > end.getTime() ? (
        <p className="text-right text-xs text-slate-400">The {RETURN_DAYS}-day return window closed on {end.toLocaleDateString("en-IN", { dateStyle: "medium" })}.</p>
      ) : null}
    </div>
  );
}

function ReturnForm({ order, close }: { order: Order; close: () => void }) {
  const { refresh } = useAuth();
  const left = returnable(order);
  const [kind, setKind] = useState<ReturnKind>("exchange");
  const [qty, setQty] = useState<Record<string, number>>(left.length === 1 ? { [left[0].id]: left[0].qty } : {});
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const items = left.filter((it) => (qty[it.id] ?? 0) > 0).map((it) => ({ id: it.id, qty: qty[it.id] }));
  const refund = left.reduce((s, it) => s + (qty[it.id] ?? 0) * it.price, 0);
  const send = async () => {
    setBusy(true); setError("");
    try { await api(`/api/orders/${order.id}/returns`, { kind, items, reason, note }); await refresh(); close(); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };
  return (
    <div className="rounded-2xl border-2 border-sky-100 bg-sky-50/40 p-4">
      <p className="font-extrabold">Return or exchange</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {([["exchange", "Exchange", "Get the same toy again, replaced"], ["return", "Return & refund", "Send it back and get your money back"]] as const).map(([k, t, d]) => (
          <label key={k} className={`flex cursor-pointer items-start gap-2 rounded-xl border-2 bg-white p-3 ${kind === k ? "border-ocean" : "border-slate-100"}`}>
            <input type="radio" name={`kind-${order.id}`} checked={kind === k} onChange={() => setKind(k)} className="mt-1 accent-ocean" />
            <span><b className="text-sm">{t}</b><span className="block text-xs text-slate-500">{d}</span></span>
          </label>
        ))}
      </div>
      <p className="mt-4 text-xs font-extrabold uppercase text-slate-500">Which items?</p>
      <ul className="mt-2 space-y-2">
        {left.map((it) => (
          <li key={it.id} className="flex items-center gap-3 rounded-xl bg-white px-3 py-2 text-sm">
            <span className="flex-1 font-semibold">{it.name} <span className="text-xs text-slate-400">{rupees(it.price)} each</span></span>
            <select aria-label={`How many ${it.name}`} value={qty[it.id] ?? 0} onChange={(e) => setQty({ ...qty, [it.id]: Number(e.target.value) })} className="rounded-lg border-2 border-slate-200 px-2 py-1 font-bold">
              {Array.from({ length: it.qty + 1 }, (_, n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs font-extrabold uppercase text-slate-500">Reason</p>
      <select aria-label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} className="mt-2 w-full rounded-xl border-2 border-slate-200 bg-white px-3 py-2 text-sm font-semibold">
        <option value="">Choose a reason…</option>{RETURN_REASONS.map((r) => <option key={r}>{r}</option>)}
      </select>
      <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} rows={2} placeholder="Tell us more (optional) — e.g. which part is broken" className="mt-2 w-full rounded-xl border-2 border-slate-200 bg-white px-3 py-2 text-sm" />
      {kind === "return" && refund > 0 && <p className="mt-2 text-sm font-semibold text-slate-600">Refund after the store gets the item back: <b className="text-ink">{rupees(refund)}</b></p>}
      <p className="mt-1 text-xs text-slate-500">Please keep the toy with its box and all parts. The store will contact you on WhatsApp to arrange the pickup.</p>
      {error && <p className="mt-2 text-sm font-bold text-coral">{error}</p>}
      <div className="mt-3 flex flex-wrap justify-end gap-2">
        <button onClick={close} className={`${pill} border-2 border-slate-200`}>Back</button>
        <button disabled={!items.length || !reason || busy} onClick={send} className={`${pill} bg-ocean text-white disabled:opacity-40`}>{busy ? "Sending…" : "Send request"}</button>
      </div>
    </div>
  );
}

function Account() {
  const params = useSearchParams();
  const highlight = params.get("order");
  const { wishlist } = useStore();
  const { customer, orders, ready, logout, refresh } = useAuth();

  // Keep order tracking live: check for updates from the store every 10 seconds while this page is open.
  useEffect(() => {
    if (!customer) return;
    const tick = () => { if (!document.hidden) refresh(); };
    const t = setInterval(tick, 10_000);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", tick); };
  }, [customer?.id, refresh]); // eslint-disable-line react-hooks/exhaustive-deps
  const address = customer?.address;
  const [tab, setTab] = useState<"orders" | "address" | "profile">("orders");

  const tabs = [
    { id: "orders", label: "My orders", icon: Package },
    { id: "address", label: "Addresses", icon: MapPin },
    { id: "profile", label: "Profile", icon: User },
  ] as const;

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[260px_1fr]">
      <aside className="h-fit rounded-3xl bg-white p-4 shadow-sm">
        <div className="flex items-center gap-3 border-b border-slate-100 p-2 pb-4">
          <span className="grid size-12 place-items-center rounded-full bg-sun text-2xl">🙂</span>
          <div>
            <p className="font-extrabold">{customer?.name ?? "Hello, friend!"}</p>
            <p className="text-xs text-slate-500">{customer?.phone ?? ""}</p>
          </div>
        </div>
        <nav className="mt-3 space-y-1">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => setTab(id)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold ${tab === id ? "bg-sky-50 text-ocean" : "hover:bg-slate-50"}`}>
              <Icon className="size-4" />{label}
            </button>
          ))}
          <Link href="/wishlist" className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold hover:bg-slate-50">
            <Heart className="size-4" />Wishlist {ready && wishlist.length > 0 && <span className="ml-auto text-xs text-slate-400">{wishlist.length}</span>}
          </Link>
        </nav>
      </aside>

      <div className="space-y-4">
        {!ready ? null : !customer ? (
          <EmptyState emoji="🔑" title="Please log in" text="Log in to see your orders, saved address and profile." action={<Link href="/login?next=/account" className="rounded-full bg-sun px-6 py-3 font-extrabold">Log in</Link>} />
        ) : tab === "orders" ? (
          orders.length === 0 ? (
            <EmptyState emoji="📦" title="No orders yet" text="When you place an order, you can track it here." action={<Link href="/products" className="rounded-full bg-sun px-6 py-3 font-extrabold">Start shopping</Link>} />
          ) : (
            orders.map((o) => <OrderCard key={o.id} order={o} highlight={o.id === highlight} />)
          )
        ) : tab === "address" ? (
          address ? (
            <div className="rounded-3xl bg-white p-6 shadow-sm">
              <h2 className="font-display text-xl font-semibold">Saved address</h2>
              <p className="mt-3 flex gap-2 text-slate-600"><MapPin className="mt-0.5 size-4 shrink-0 text-coral" />
                <span><b className="text-ink">{address.name}</b> · {address.phone}<br />{address.line || "—"}{address.landmark && `, near ${address.landmark}`}{address.pincode && `, ${address.pincode}`}</span>
              </p>
              <p className="mt-4 text-xs text-slate-500">Your address is saved when you place an order.</p>
            </div>
          ) : (
            <EmptyState emoji="🏠" title="No saved address" text="Your address will be saved when you place your first order." />
          )
        ) : (
          <div className="rounded-3xl bg-white p-6 shadow-sm">
            <h2 className="font-display text-xl font-semibold">Profile</h2>
            <dl className="mt-3 space-y-1.5 text-sm">
              <div><dt className="inline text-slate-500">Name: </dt><dd className="inline font-bold">{customer.name}</dd></div>
              <div><dt className="inline text-slate-500">Mobile: </dt><dd className="inline font-bold">{customer.phone}</dd></div>
              <div><dt className="inline text-slate-500">Email: </dt><dd className="inline font-bold">{customer.email || "—"}</dd></div>
              <div><dt className="inline text-slate-500">Member since: </dt><dd className="inline font-bold">{new Date(customer.createdAt).toLocaleDateString("en-IN", { dateStyle: "medium" })}</dd></div>
            </dl>
            <button onClick={logout} className="mt-5 inline-flex items-center gap-2 rounded-full border-2 border-slate-200 px-4 py-2 text-sm font-extrabold hover:border-coral hover:text-coral"><LogOut className="size-4" />Log out</button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function AccountPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <Breadcrumb items={[{ label: "My account" }]} />
      <h1 className="mt-3 font-display text-3xl font-semibold">My account</h1>
      <Suspense fallback={null}><Account /></Suspense>
    </div>
  );
}
