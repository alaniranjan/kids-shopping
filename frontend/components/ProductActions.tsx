"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CircleAlert, CircleCheck, Heart, MapPin, Minus, Plus, ShoppingCart, Store, Truck, Zap } from "lucide-react";
import { type Product } from "@/lib/catalog";
import { useStore } from "@/lib/store";
import { ProductImage } from "./ui";

const TINTS = ["", "#FFFFFF", "#FFF3C4", "#E3F0FF", "#EAF8EC"];

export function Gallery({ product }: { product: Product }) {
  const [i, setI] = useState(0);
  const variant = (k: number) => ({ ...product, color: TINTS[k] || product.color });
  return (
    <div className="flex flex-col-reverse gap-3 sm:flex-row">
      <div className="flex gap-3 sm:flex-col">
        {TINTS.map((_, k) => (
          <button
            key={k}
            onClick={() => setI(k)}
            className={`size-16 overflow-hidden rounded-2xl border-2 sm:size-20 ${k === i ? "border-ocean" : "border-transparent"}`}
            aria-label={`View image ${k + 1}`}
          >
            <ProductImage product={variant(k)} size="sm" />
          </button>
        ))}
      </div>
      <div className="aspect-square flex-1 overflow-hidden rounded-[32px] border border-slate-100">
        <ProductImage product={variant(i)} size="lg" />
      </div>
    </div>
  );
}

export function BuyBox({ product }: { product: Product }) {
  const router = useRouter();
  const { addToCart, toggleWishlist, inWishlist, location, openLocation, ready } = useStore();
  const [qty, setQty] = useState(1);
  const liked = ready && inWishlist(product.id);

  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm font-bold text-slate-500">Quantity</p>
        <div className="mt-2 inline-flex items-center rounded-full border-2 border-slate-200 bg-white">
          <button onClick={() => setQty(Math.max(1, qty - 1))} className="p-2.5 hover:text-ocean" aria-label="Decrease"><Minus className="size-4" /></button>
          <span className="w-10 text-center font-extrabold">{qty}</span>
          <button onClick={() => setQty(Math.min(10, qty + 1))} className="p-2.5 hover:text-ocean" aria-label="Increase"><Plus className="size-4" /></button>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          disabled={!product.inStock}
          onClick={() => addToCart(product.id, qty)}
          className="flex flex-1 items-center justify-center gap-2 rounded-full bg-sun px-6 py-3.5 font-extrabold hover:bg-sun-dark disabled:bg-slate-100 disabled:text-slate-400"
        >
          <ShoppingCart className="size-5" /> Add to cart
        </button>
        <button
          disabled={!product.inStock}
          onClick={() => { addToCart(product.id, qty); router.push("/checkout"); }}
          className="flex flex-1 items-center justify-center gap-2 rounded-full bg-ocean px-6 py-3.5 font-extrabold text-white hover:bg-ocean-dark disabled:bg-slate-100 disabled:text-slate-400"
        >
          <Zap className="size-5" /> Buy now
        </button>
        <button
          onClick={() => toggleWishlist(product.id)}
          className="grid size-[52px] place-items-center rounded-full border-2 border-slate-200 bg-white hover:border-coral"
          aria-label="Wishlist"
        >
          <Heart className={`size-5 ${liked ? "fill-coral text-coral" : ""}`} />
        </button>
      </div>
      {!product.inStock && <p className="text-sm font-bold text-coral">Currently out of stock — message us on WhatsApp to check when it&apos;s back.</p>}

      <div className="rounded-3xl border border-sky-100 bg-sky-50 p-5">
        <p className="flex items-center gap-2 font-extrabold"><Truck className="size-5 text-ocean" /> Delivery options</p>
        {ready && location ? (
          <div className="mt-3 text-sm">
            {location.deliverable ? (
              <>
                <p className="flex gap-2 font-bold text-emerald-700"><CircleCheck className="size-4 shrink-0" />Home delivery available to {location.label} ({location.distanceKm} km)</p>
                {location.express && <p className="mt-1 flex gap-2 font-bold text-[#c2410c]"><Zap className="size-4 shrink-0" />Express delivery{location.express.eta && ` ${location.express.eta.toLowerCase()}`} available</p>}
              </>
            ) : (
              <p className="flex gap-2 font-bold text-amber-700"><CircleAlert className="size-4 shrink-0" />{location.label} is not serviceable for home delivery — store pickup available</p>
            )}
            <button onClick={() => openLocation(true)} className="mt-2 text-xs font-extrabold text-ocean underline">Change location</button>
          </div>
        ) : (
          <button onClick={() => openLocation(true)} className="mt-3 flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-extrabold text-ocean shadow-sm">
            <MapPin className="size-4" /> Check delivery to my location
          </button>
        )}
        <p className="mt-3 flex gap-2 text-sm text-slate-600"><Store className="size-4 shrink-0" /> Free store pickup — ready after we confirm on WhatsApp</p>
      </div>
    </div>
  );
}
