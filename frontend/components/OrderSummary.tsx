"use client";

import { rupees } from "@/lib/catalog";
import { useStore } from "@/lib/store";
import { useCharges } from "@/lib/catalog-context";
import { priceOrder } from "@/lib/pricing";

export default function OrderSummary({ pickup = false, expressFee, children }: { pickup?: boolean; expressFee?: number; children?: React.ReactNode }) {
  const { subtotal, cartItems } = useStore();
  const price = priceOrder(subtotal, pickup ? "pickup" : "delivery", useCharges(), expressFee);
  const mrpTotal = cartItems.reduce((s, l) => s + l.product.mrp * l.qty, 0);
  const savings = mrpTotal - subtotal;
  const fee = price.deliveryFee;

  return (
    <div className="rounded-3xl bg-white p-6 shadow-sm">
      <h2 className="font-display text-xl font-semibold">Order summary</h2>
      <dl className="mt-4 space-y-2.5 text-sm">
        <div className="flex justify-between"><dt className="text-slate-500">MRP total</dt><dd>{rupees(mrpTotal)}</dd></div>
        {savings > 0 && <div className="flex justify-between"><dt className="text-slate-500">Discount</dt><dd className="font-bold text-mint">− {rupees(savings)}</dd></div>}
        <div className="flex justify-between"><dt className="text-slate-500">Subtotal</dt><dd>{rupees(subtotal)}</dd></div>
        <div className="flex justify-between">
          <dt className="text-slate-500">{pickup ? "Store pickup" : expressFee !== undefined ? "Express delivery" : "Delivery"}</dt>
          <dd className={fee === 0 ? "font-bold text-mint" : ""}>{fee === 0 ? "FREE" : rupees(fee)}</dd>
        </div>
        {price.surcharge > 0 && <div className="flex justify-between"><dt className="text-slate-500">{price.surchargeLabel}</dt><dd>{rupees(price.surcharge)}</dd></div>}
      </dl>
      <div className="mt-4 flex justify-between border-t border-dashed border-slate-200 pt-4 text-lg font-black">
        <span>Total</span><span>{rupees(price.total)}</span>
      </div>
      {savings > 0 && <p className="mt-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700">You save {rupees(savings)} on this order 🎉</p>}
      {children}
    </div>
  );
}
