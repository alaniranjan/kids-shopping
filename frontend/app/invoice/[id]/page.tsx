import { notFound } from "next/navigation";
import { currentCustomer, isAdmin } from "@/lib/server/auth";
import { readDb } from "@/lib/server/db";
import { rupees } from "@/lib/catalog";
import { SHOP, STORES } from "@/lib/config";
import PrintButton from "./PrintButton";

export const metadata = { title: "Invoice | Little Factory" };

// Printable invoice. Visible to the admin, or to the customer who placed the order.
export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = await readDb();
  const order = db.orders.find((o) => o.id === id);
  if (!order) notFound();
  const [admin, me] = await Promise.all([isAdmin(), currentCustomer()]);
  if (!admin && me?.id !== order.customerId) notFound();

  const customer = db.customers.find((c) => c.id === order.customerId);
  const store = STORES.find((s) => s.name === order.storeName) ?? STORES[0];
  const date = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { dateStyle: "medium" });
  const paidAt = order.history.find((h) => h.status === "paid")?.at;

  return (
    <div className="min-h-screen bg-slate-100 py-8 print:bg-white print:py-0">
      <div className="mx-auto mb-4 flex max-w-3xl justify-end gap-2 px-4 print:hidden">
        <PrintButton />
      </div>
      <article className="mx-auto max-w-3xl bg-white p-10 text-sm text-slate-800 shadow-sm print:max-w-none print:p-0 print:shadow-none">
        <header className="flex flex-wrap items-start justify-between gap-6 border-b border-slate-200 pb-6">
          <div>
            <p className="font-display text-2xl font-semibold text-ink">{SHOP.name}</p>
            <p className="text-slate-500">{SHOP.tagline}</p>
            <p className="mt-2 max-w-xs text-slate-600">{store.address}</p>
            <p className="text-slate-600">Phone: {SHOP.phoneDisplay}{SHOP.email && ` · ${SHOP.email}`}</p>
          </div>
          <div className="text-right">
            <p className="text-2xl font-bold uppercase tracking-wide text-slate-900">Invoice</p>
            <p className="mt-2"><span className="text-slate-500">Invoice no.</span> <b>INV-{order.id}</b></p>
            <p><span className="text-slate-500">Order no.</span> #{order.id}</p>
            <p><span className="text-slate-500">Date</span> {date(order.createdAt)}</p>
            <p className="mt-2">
              <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${order.paymentStatus === "paid" ? "bg-emerald-100 text-emerald-800" : order.paymentStatus === "refunded" ? "bg-rose-100 text-rose-800" : "bg-amber-100 text-amber-800"}`}>
                {order.status === "cancelled" ? "CANCELLED" : order.paymentStatus === "paid" ? "PAID" : order.paymentStatus === "refunded" ? "REFUNDED" : "PAYMENT DUE"}
              </span>
            </p>
          </div>
        </header>

        <section className="grid gap-6 border-b border-slate-200 py-6 sm:grid-cols-2">
          <div>
            <p className="text-xs font-bold uppercase text-slate-500">Bill to</p>
            <p className="mt-1 font-semibold">{customer?.name ?? order.address.name}</p>
            <p>{order.address.phone}</p>
            {customer?.email && <p>{customer.email}</p>}
          </div>
          <div>
            <p className="text-xs font-bold uppercase text-slate-500">{order.mode === "delivery" ? "Deliver to" : "Store pickup"}</p>
            {order.mode === "delivery" ? (
              <p className="mt-1">{order.address.name}<br />{order.address.line}{order.address.landmark && `, near ${order.address.landmark}`}<br />{order.address.pincode}</p>
            ) : <p className="mt-1">{order.storeName}</p>}
            <p className="mt-1 text-slate-500">{order.slot}</p>
          </div>
        </section>

        <table className="mt-6 w-full">
          <thead className="border-b border-slate-300 text-left text-xs uppercase text-slate-500">
            <tr><th className="py-2">#</th><th className="py-2">Item</th><th className="py-2 text-right">Price</th><th className="py-2 text-right">Qty</th><th className="py-2 text-right">Amount</th></tr>
          </thead>
          <tbody>
            {order.items.map((it, i) => (
              <tr key={it.id} className="border-b border-slate-100">
                <td className="py-2 text-slate-500">{i + 1}</td>
                <td className="py-2">{it.name}<span className="ml-2 text-xs text-slate-400">{it.id}</span></td>
                <td className="py-2 text-right">{rupees(it.price)}</td>
                <td className="py-2 text-right">{it.qty}</td>
                <td className="py-2 text-right font-semibold">{rupees(it.price * it.qty)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-4 ml-auto w-full max-w-xs space-y-1.5">
          <div className="flex justify-between"><span className="text-slate-500">Subtotal</span><span>{rupees(order.subtotal)}</span></div>
          <div className="flex justify-between"><span className="text-slate-500">{order.mode === "pickup" ? "Pickup" : order.speed === "express" ? "Express delivery" : "Delivery"}</span><span>{order.deliveryFee ? rupees(order.deliveryFee) : "FREE"}</span></div>
          {!!order.surcharge && <div className="flex justify-between"><span className="text-slate-500">{order.surchargeLabel}</span><span>{rupees(order.surcharge)}</span></div>}
          <div className="flex justify-between border-t border-slate-300 pt-2 text-base font-bold"><span>Total</span><span>{rupees(order.total)}</span></div>
          <div className="flex justify-between text-slate-500"><span>Payment</span><span>{order.payment}{paidAt && ` · paid ${date(paidAt)}`}</span></div>
          {(order.returns ?? []).filter((r) => r.status === "completed" && r.refundAmount).map((r) => (
            <div key={r.id} className="flex justify-between text-rose-700"><span>Refund for return {r.id} ({date(r.updatedAt)})</span><span>−{rupees(r.refundAmount!)}</span></div>
          ))}
        </div>

        <footer className="mt-10 border-t border-slate-200 pt-4 text-center text-xs text-slate-500">
          Thank you for shopping with {SHOP.name}! For help with this order, call or WhatsApp {SHOP.phoneDisplay}.
          <br />This is a computer-generated invoice.
        </footer>
      </article>
    </div>
  );
}
