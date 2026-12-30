"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ChevronDown, Heart, MapPin, Search, ShoppingCart, Sparkles, Truck, User, X, CircleCheck, CircleAlert } from "lucide-react";
import { CATEGORIES, NAV } from "@/lib/catalog";
import { SHOP } from "@/lib/config";
import { useStore } from "@/lib/store";
import { useAuth } from "@/lib/auth-client";
import { useCharges } from "@/lib/catalog-context";
import Logo from "./Logo";

function SearchBox() {
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  useEffect(() => setQ(params.get("q") ?? ""), [params]);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (q.trim()) router.push(`/search?q=${encodeURIComponent(q.trim())}`);
      }}
      className="flex h-11 w-full items-center rounded-full border-2 border-transparent bg-slate-100 pl-5 pr-1.5 focus-within:border-ocean focus-within:bg-white"
    >
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search toys, games & learning kits…"
        className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400"
        aria-label="Search products"
      />
      {q && (
        <button type="button" onClick={() => setQ("")} className="p-1.5 text-slate-400 hover:text-ink" aria-label="Clear search">
          <X className="size-4" />
        </button>
      )}
      <button type="submit" className="grid size-8 place-items-center rounded-full bg-ocean text-white hover:bg-ocean-dark" aria-label="Search">
        <Search className="size-4" />
      </button>
    </form>
  );
}

function IconLink({ href, icon, label, count }: { href: string; icon: React.ReactNode; label: string; count?: number }) {
  return (
    <Link href={href} className="relative flex flex-col items-center gap-0.5 rounded-xl px-2.5 py-1 text-xs font-bold hover:bg-slate-100 sm:flex-row sm:gap-1.5 sm:text-sm">
      <span className="relative">
        {icon}
        {!!count && (
          <span className="absolute -right-2 -top-2 grid min-w-[18px] place-items-center rounded-full bg-coral px-1 text-[10px] font-black leading-[18px] text-white">
            {count}
          </span>
        )}
      </span>
      <span className="hidden md:inline">{label}</span>
    </Link>
  );
}

export default function Header() {
  const { cartCount, wishlist, location, openLocation, ready } = useStore();
  const { customer } = useAuth();
  const { freeDeliveryAbove } = useCharges();
  const [showBar, setShowBar] = useState(true);

  return (
    <header className="sticky top-0 z-40 bg-white shadow-[0_2px_16px_rgba(31,42,68,.08)]">
      {showBar && (
        <div className="relative bg-sun px-10 py-1.5 text-center text-xs font-extrabold sm:text-sm">
          <Truck className="mr-1.5 inline size-4 -translate-y-px" />
          Free home delivery in our delivery area on orders above ₹{freeDeliveryAbove}
          <span className="mx-2 hidden sm:inline">|</span>
          <span className="hidden sm:inline">Store pickup available</span>
          <button onClick={() => setShowBar(false)} className="absolute right-3 top-1/2 -translate-y-1/2 p-1" aria-label="Close announcement">
            <X className="size-4" />
          </button>
        </div>
      )}

      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
        <Logo />

        <button
          onClick={() => openLocation(true)}
          className="flex items-center gap-1.5 rounded-xl px-2 py-1 text-left hover:bg-slate-100"
        >
          <MapPin className="size-5 text-coral" />
          <span className="leading-tight">
            <span className="block text-[11px] font-semibold text-slate-500">Deliver to</span>
            <span className="flex items-center gap-1 text-sm font-extrabold">
              {ready && location ? (
                <>
                  {location.label}
                  {location.deliverable ? <CircleCheck className="size-3.5 text-mint" /> : <CircleAlert className="size-3.5 text-amber-500" />}
                </>
              ) : (
                "Check location"
              )}
              <ChevronDown className="size-3.5" />
            </span>
          </span>
        </button>

        <div className="order-last w-full lg:order-none lg:w-auto lg:flex-1">
          <Suspense fallback={<div className="h-11 rounded-full bg-slate-100" />}>
            <SearchBox />
          </Suspense>
        </div>

        <nav className="ml-auto flex items-center gap-1">
          <IconLink href={customer ? "/account" : "/login"} icon={<User className="size-5" />} label={customer ? customer.name.split(" ")[0].slice(0, 12) : "Log in"} />
          <IconLink href="/wishlist" icon={<Heart className="size-5" />} label="Wishlist" count={ready ? wishlist.length : 0} />
          <IconLink href="/cart" icon={<ShoppingCart className="size-5" />} label="Cart" count={ready ? cartCount : 0} />
        </nav>
      </div>

      <div className="bg-ink text-white">
        <div className="no-scrollbar mx-auto flex max-w-7xl items-stretch overflow-x-auto px-2 text-sm font-bold lg:overflow-visible">
          {NAV.map((group) => (
            <div key={group.label} className="group relative">
              <Link
                href={`/products?category=${group.cats.join(",")}`}
                className="flex items-center gap-1 whitespace-nowrap px-4 py-3 hover:bg-white/10"
              >
                {group.label}
                <ChevronDown className="size-3.5 opacity-70 transition group-hover:rotate-180" />
              </Link>
              <div className="invisible absolute left-0 top-full z-50 hidden min-w-56 translate-y-1 rounded-2xl bg-white p-2 text-ink opacity-0 shadow-xl transition group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 lg:block">
                {group.cats.map((slug) => {
                  const c = CATEGORIES.find((x) => x.slug === slug)!;
                  return (
                    <Link key={slug} href={`/products?category=${slug}`} className="flex items-center gap-3 rounded-xl px-3 py-2 hover:bg-slate-100">
                      <span className={`grid size-8 place-items-center rounded-lg text-lg ${c.tint}`}>{c.emoji}</span>
                      {c.name}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
          <Link href="/products?sort=discount" className="ml-auto flex items-center gap-1.5 whitespace-nowrap bg-coral px-6 py-3 hover:brightness-110">
            <Sparkles className="size-4" /> Offers
          </Link>
        </div>
      </div>
    </header>
  );
}
