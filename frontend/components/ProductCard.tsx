"use client";

import Link from "next/link";
import { Heart, ShoppingCart, Trash2 } from "lucide-react";
import { rupees, type Product } from "@/lib/catalog";
import { useStore } from "@/lib/store";
import { ProductImage, Stars } from "./ui";

export default function ProductCard({ product, variant = "default" }: { product: Product; variant?: "default" | "wishlist" }) {
  const { addToCart, toggleWishlist, inWishlist, ready } = useStore();
  const liked = ready && inWishlist(product.id);

  return (
    <article className="group flex flex-col overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-[0_6px_20px_rgba(31,42,68,.05)] transition hover:-translate-y-1 hover:shadow-[0_14px_30px_rgba(31,42,68,.12)]">
      <div className="relative m-2 aspect-square overflow-hidden rounded-[20px]">
        <Link href={`/products/${product.slug}`} className="block size-full transition duration-300 group-hover:scale-105">
          <ProductImage product={product} />
        </Link>
        <div className="absolute left-2 top-2 flex flex-col gap-1">
          {product.discount > 0 && (
            <span className="rounded-full bg-mint px-2 py-0.5 text-[11px] font-black text-white">{product.discount}% OFF</span>
          )}
          {product.isNew && <span className="rounded-full bg-ocean px-2 py-0.5 text-[11px] font-black text-white">NEW</span>}
        </div>
        <button
          onClick={() => toggleWishlist(product.id)}
          className="absolute right-2 top-2 grid size-9 place-items-center rounded-full bg-white/90 shadow-sm hover:scale-110"
          aria-label={liked ? "Remove from wishlist" : "Add to wishlist"}
        >
          {variant === "wishlist" ? (
            <Trash2 className="size-4 text-slate-500" />
          ) : (
            <Heart className={`size-4 ${liked ? "fill-coral text-coral" : "text-slate-500"}`} />
          )}
        </button>
        {!product.inStock && (
          <span className="absolute inset-x-2 bottom-2 rounded-xl bg-ink/80 py-1 text-center text-xs font-bold text-white">Out of stock</span>
        )}
      </div>

      <div className="flex flex-1 flex-col px-4 pb-4 pt-1">
        <Link href={`/products/${product.slug}`} className="line-clamp-2 min-h-[2.6em] text-sm font-bold leading-snug hover:text-ocean">
          {product.name}
        </Link>
        <div className="mt-1"><Stars rating={product.rating} reviews={product.reviews} /></div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-lg font-black">{rupees(product.price)}</span>
          {product.mrp > product.price && <span className="text-xs text-slate-400 line-through">{rupees(product.mrp)}</span>}
        </div>
        <button
          disabled={!product.inStock}
          onClick={() => {
            addToCart(product.id);
            if (variant === "wishlist") toggleWishlist(product.id);
          }}
          className="mt-3 flex items-center justify-center gap-2 rounded-full bg-sun py-2.5 text-sm font-extrabold text-ink transition hover:bg-sun-dark disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
        >
          <ShoppingCart className="size-4" />
          {variant === "wishlist" ? "Move to cart" : "Add to cart"}
        </button>
      </div>
    </article>
  );
}
