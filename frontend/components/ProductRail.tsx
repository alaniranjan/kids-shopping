"use client";

import { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Product } from "@/lib/catalog";
import ProductCard from "./ProductCard";

export default function ProductRail({ products }: { products: Product[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const scroll = (d: number) => ref.current?.scrollBy({ left: d * ref.current.clientWidth * 0.8, behavior: "smooth" });

  return (
    <div className="relative">
      <div ref={ref} className="no-scrollbar -mx-1 flex snap-x gap-4 overflow-x-auto px-1 pb-3">
        {products.map((p) => (
          <div key={p.id} className="w-[calc(50%-8px)] shrink-0 snap-start sm:w-[calc(33.3%-11px)] lg:w-[calc(20%-13px)]">
            <ProductCard product={p} />
          </div>
        ))}
      </div>
      <button onClick={() => scroll(-1)} className="absolute -left-4 top-1/3 hidden size-10 place-items-center rounded-full bg-white shadow-lg hover:scale-110 md:grid" aria-label="Scroll left">
        <ChevronLeft className="size-5" />
      </button>
      <button onClick={() => scroll(1)} className="absolute -right-4 top-1/3 hidden size-10 place-items-center rounded-full bg-white shadow-lg hover:scale-110 md:grid" aria-label="Scroll right">
        <ChevronRight className="size-5" />
      </button>
    </div>
  );
}
