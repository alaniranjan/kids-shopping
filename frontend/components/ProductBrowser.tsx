"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { ChevronDown, SlidersHorizontal, Star, X } from "lucide-react";
import { useCatalog } from "@/lib/catalog-context";
import { AGES, brandsOf, CATEGORIES, PRICE_RANGES, categoryName, ageLabel, filterProducts, type Filters } from "@/lib/catalog";
import ProductCard from "./ProductCard";
import { EmptyState, TrustBar } from "./ui";

const PAGE = 24;
const SORTS = [
  ["popular", "Popular"],
  ["new", "Newest"],
  ["discount", "Best discount"],
  ["price-asc", "Price: Low to High"],
  ["price-desc", "Price: High to Low"],
  ["rating", "Customer rating"],
];

const list = (v: string | null) => (v ? v.split(",").filter(Boolean) : []);

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <div className="border-b border-slate-100 py-4 last:border-0">
      <button onClick={() => setOpen(!open)} className="flex w-full items-center justify-between text-sm font-extrabold">
        {title}
        <ChevronDown className={`size-4 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && <div className="mt-3 space-y-2">{children}</div>}
    </div>
  );
}

function Check({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: React.ReactNode }) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-600 hover:text-ink">
      <input type="checkbox" checked={checked} onChange={onChange} className="size-4 rounded accent-ocean" />
      {label}
    </label>
  );
}

export default function ProductBrowser({ mode }: { mode: "list" | "search" }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const products = useCatalog();
  const BRANDS = useMemo(() => brandsOf(products), [products]);
  const [limit, setLimit] = useState(PAGE);
  const [showFilters, setShowFilters] = useState(false);

  const filters: Filters = {
    q: params.get("q") ?? undefined,
    category: list(params.get("category")),
    age: list(params.get("age")),
    price: list(params.get("price")),
    brand: list(params.get("brand")),
    rating: Number(params.get("rating")) || undefined,
    inStock: params.get("stock") === "1",
    sort: params.get("sort") ?? "popular",
  };
  const results = useMemo(() => filterProducts(products, filters), [params, products]); // eslint-disable-line react-hooks/exhaustive-deps

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value); else next.delete(key);
    setLimit(PAGE);
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };
  const toggle = (key: string, current: string[], v: string) =>
    setParam(key, (current.includes(v) ? current.filter((x) => x !== v) : [...current, v]).join(",") || null);

  const chips: { label: string; clear: () => void }[] = [
    ...filters.category!.map((c) => ({ label: categoryName(c), clear: () => toggle("category", filters.category!, c) })),
    ...filters.age!.map((a) => ({ label: ageLabel(a), clear: () => toggle("age", filters.age!, a) })),
    ...filters.price!.map((p) => ({ label: PRICE_RANGES.find((r) => r.id === p)?.label ?? p, clear: () => toggle("price", filters.price!, p) })),
    ...filters.brand!.map((b) => ({ label: b, clear: () => toggle("brand", filters.brand!, b) })),
    ...(filters.rating ? [{ label: `${filters.rating}★ & above`, clear: () => setParam("rating", null) }] : []),
    ...(filters.inStock ? [{ label: "In stock", clear: () => setParam("stock", null) }] : []),
  ];

  const clearAll = () => router.replace(mode === "search" && filters.q ? `${pathname}?q=${encodeURIComponent(filters.q)}` : pathname, { scroll: false });

  const title =
    mode === "search"
      ? filters.q ? <>Showing {results.length} results for <span className="text-ocean">&ldquo;{filters.q}&rdquo;</span></> : "Search toys"
      : filters.category!.length === 1 ? categoryName(filters.category![0]) : "Toys & Games";

  const sidebar = (
    <div className="rounded-3xl bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-lg font-semibold">Filter by</h2>
        {chips.length > 0 && <button onClick={clearAll} className="text-xs font-extrabold text-coral">Clear all</button>}
      </div>
      <Group title="Category">
        {CATEGORIES.map((c) => (
          <Check key={c.slug} checked={filters.category!.includes(c.slug)} onChange={() => toggle("category", filters.category!, c.slug)} label={<>{c.emoji} {c.name}</>} />
        ))}
      </Group>
      <Group title="Age">
        {AGES.map((a) => <Check key={a.id} checked={filters.age!.includes(a.id)} onChange={() => toggle("age", filters.age!, a.id)} label={a.label} />)}
      </Group>
      <Group title="Price range">
        {PRICE_RANGES.map((r) => <Check key={r.id} checked={filters.price!.includes(r.id)} onChange={() => toggle("price", filters.price!, r.id)} label={r.label} />)}
      </Group>
      <Group title="Brand">
        {BRANDS.map((b) => <Check key={b} checked={filters.brand!.includes(b)} onChange={() => toggle("brand", filters.brand!, b)} label={b} />)}
      </Group>
      <Group title="Customer rating">
        {[4.5, 4, 3.5].map((r) => (
          <label key={r} className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-600">
            <input type="radio" name="rating" checked={filters.rating === r} onChange={() => setParam("rating", String(r))} className="size-4 accent-ocean" />
            <Star className="size-3.5 fill-amber-400 text-amber-400" /> {r} & above
          </label>
        ))}
      </Group>
      <Group title="Availability">
        <Check checked={!!filters.inStock} onChange={() => setParam("stock", filters.inStock ? null : "1")} label="In stock only" />
      </Group>
    </div>
  );

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-display text-2xl font-semibold sm:text-3xl">{title}</h1>
        <div className="flex items-center gap-2">
          <button onClick={() => setShowFilters(true)} className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-bold lg:hidden">
            <SlidersHorizontal className="size-4" /> Filters {chips.length > 0 && `(${chips.length})`}
          </button>
          <label className="flex items-center gap-2 text-sm font-semibold text-slate-500">
            <span className="hidden sm:inline">Sort by</span>
            <select value={filters.sort} onChange={(e) => setParam("sort", e.target.value)} className="rounded-full border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-ink outline-none">
              {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
        </div>
      </div>

      {chips.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {chips.map((c) => (
            <button key={c.label} onClick={c.clear} className="flex items-center gap-1 rounded-full bg-sky-100 px-3 py-1 text-xs font-bold text-ocean hover:bg-sky-200">
              {c.label} <X className="size-3" />
            </button>
          ))}
        </div>
      )}

      <div className="mt-5 grid gap-6 lg:grid-cols-[260px_1fr]">
        <aside className="hidden lg:block">{sidebar}</aside>

        {showFilters && (
          <div className="fixed inset-0 z-50 bg-ink/50 lg:hidden" onClick={() => setShowFilters(false)}>
            <div className="animate-pop absolute inset-y-0 left-0 w-80 max-w-[85vw] overflow-y-auto bg-cream p-3" onClick={(e) => e.stopPropagation()}>
              <button onClick={() => setShowFilters(false)} className="mb-2 ml-auto flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-sm font-bold">
                Done <X className="size-4" />
              </button>
              {sidebar}
            </div>
          </div>
        )}

        <div>
          <p className="mb-3 text-sm font-semibold text-slate-500">
            Showing {Math.min(limit, results.length)} of {results.length} products
          </p>
          {results.length === 0 ? (
            <EmptyState emoji="🔍" title="No toys found" text="Try a different word or remove some filters." action={<button onClick={clearAll} className="rounded-full bg-sun px-6 py-3 font-extrabold">Clear filters</button>} />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
                {results.slice(0, limit).map((p) => <ProductCard key={p.id} product={p} />)}
              </div>
              {limit < results.length && (
                <div className="mt-8 text-center">
                  <button onClick={() => setLimit(limit + PAGE)} className="rounded-full border-2 border-ink px-8 py-3 font-extrabold hover:bg-ink hover:text-white">
                    Load more toys
                  </button>
                </div>
              )}
            </>
          )}
          <div className="mt-10"><TrustBar /></div>
        </div>
      </div>
    </div>
  );
}
