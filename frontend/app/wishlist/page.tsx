"use client";

import Link from "next/link";
import { findById } from "@/lib/catalog";
import { useCatalog } from "@/lib/catalog-context";
import { useStore } from "@/lib/store";
import ProductCard from "@/components/ProductCard";
import { Breadcrumb, EmptyState } from "@/components/ui";

export default function WishlistPage() {
  const { wishlist, ready } = useStore();
  const products = useCatalog();
  const items = wishlist.map((id) => findById(products, id)).filter((p) => !!p);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <Breadcrumb items={[{ label: "Wishlist" }]} />
      <h1 className="mt-3 font-display text-3xl font-semibold">
        My wishlist {ready && <span className="text-slate-400">({items.length} items)</span>}
      </h1>
      <div className="mt-6">
        {!ready ? null : items.length === 0 ? (
          <EmptyState
            emoji="💛"
            title="Your wishlist is empty"
            text="Tap the heart on any toy to save it here for later."
            action={<Link href="/products" className="rounded-full bg-sun px-6 py-3 font-extrabold">Find toys</Link>}
          />
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {items.map((p) => <ProductCard key={p.id} product={p} variant="wishlist" />)}
          </div>
        )}
      </div>
    </div>
  );
}
