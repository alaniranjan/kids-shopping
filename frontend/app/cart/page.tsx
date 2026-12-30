"use client";

import Link from "next/link";
import { ArrowRight, Minus, Plus, Trash2, Truck, X } from "lucide-react";
import { useState } from "react";
import { rupees } from "@/lib/catalog";
import { useCharges } from "@/lib/catalog-context";
import { useStore } from "@/lib/store";
import OrderSummary from "@/components/OrderSummary";
import { Breadcrumb, EmptyState, ProductImage, Stars } from "@/components/ui";

export default function CartPage() {
  const { cartItems, setQty, removeFromCart, subtotal, ready } = useStore();
  const [hideBar, setHideBar] = useState(false);
  const { freeDeliveryAbove } = useCharges();
  const remaining = freeDeliveryAbove > 0 ? Math.max(0, freeDeliveryAbove - subtotal) : 0;
  const progress = freeDeliveryAbove > 0 ? Math.min(100, (subtotal / freeDeliveryAbove) * 100) : 0;

  if (!ready) return <div className="min-h-[50vh]" />;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <Breadcrumb items={[{ label: "Cart" }]} />
      <h1 className="mt-3 font-display text-3xl font-semibold">My cart</h1>

      {cartItems.length === 0 ? (
        <div className="mt-6">
          <EmptyState emoji="🛒" title="Your cart is empty" text="Let's find something fun to play with!" action={<Link href="/products" className="rounded-full bg-sun px-6 py-3 font-extrabold">Start shopping</Link>} />
        </div>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="space-y-4">
            {!hideBar && (
              <div className="relative rounded-2xl bg-emerald-50 p-4 pr-10">
                <p className="flex items-center gap-2 text-sm font-bold text-emerald-800">
                  <Truck className="size-5" />
                  {freeDeliveryAbove === 0 ? <>Home delivery available within our delivery area</> : remaining > 0 ? <>Add {rupees(remaining)} more for FREE home delivery</> : <>Free delivery unlocked! 🎉</>}
                </p>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-emerald-100">
                  <div className="h-full rounded-full bg-mint transition-all" style={{ width: `${progress}%` }} />
                </div>
                <button onClick={() => setHideBar(true)} className="absolute right-3 top-3 text-emerald-700" aria-label="Dismiss"><X className="size-4" /></button>
              </div>
            )}

            <div className="overflow-hidden rounded-3xl bg-white shadow-sm">
              <div className="hidden grid-cols-[1fr_140px_100px_40px] gap-4 border-b border-slate-100 px-6 py-3 text-xs font-extrabold uppercase text-slate-400 sm:grid">
                <span>Product</span><span className="text-center">Quantity</span><span className="text-right">Price</span><span />
              </div>
              {cartItems.map(({ product: p, qty }) => (
                <div key={p.id} className="grid grid-cols-[1fr_auto] items-center gap-4 border-b border-slate-100 px-4 py-4 last:border-0 sm:grid-cols-[1fr_140px_100px_40px] sm:px-6">
                  <div className="flex items-center gap-4">
                    <Link href={`/products/${p.slug}`} className="size-20 shrink-0 overflow-hidden rounded-2xl"><ProductImage product={p} size="sm" /></Link>
                    <div>
                      <Link href={`/products/${p.slug}`} className="font-bold leading-snug hover:text-ocean">{p.name}</Link>
                      <div className="mt-1"><Stars rating={p.rating} reviews={p.reviews} /></div>
                      <p className="mt-1 text-sm"><b>{rupees(p.price)}</b> {p.mrp > p.price && <span className="text-xs text-slate-400 line-through">{rupees(p.mrp)}</span>}</p>
                    </div>
                  </div>
                  <div className="col-span-2 flex items-center justify-between gap-4 sm:col-span-1 sm:contents">
                    <div className="mx-auto inline-flex items-center rounded-full border-2 border-slate-200">
                      <button onClick={() => setQty(p.id, qty - 1)} className="p-2 hover:text-ocean" aria-label="Decrease"><Minus className="size-3.5" /></button>
                      <span className="w-8 text-center text-sm font-extrabold">{qty}</span>
                      <button onClick={() => setQty(p.id, qty + 1)} className="p-2 hover:text-ocean" aria-label="Increase"><Plus className="size-3.5" /></button>
                    </div>
                    <span className="text-right font-black">{rupees(p.price * qty)}</span>
                    <button onClick={() => removeFromCart(p.id)} className="grid size-9 place-items-center rounded-full text-slate-400 hover:bg-rose-50 hover:text-coral" aria-label="Remove">
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <Link href="/products" className="inline-block text-sm font-extrabold text-ocean hover:underline">← Continue shopping</Link>
          </div>

          <div className="lg:sticky lg:top-44 lg:self-start">
            <OrderSummary>
              <Link href="/checkout" className="mt-5 flex items-center justify-center gap-2 rounded-full bg-sun py-3.5 font-extrabold hover:bg-sun-dark">
                Proceed to checkout <ArrowRight className="size-4" />
              </Link>
            </OrderSummary>
          </div>
        </div>
      )}
    </div>
  );
}
