import Link from "next/link";
import { ChevronRight, Star, ShieldCheck, Store, Wallet, Truck } from "lucide-react";
import type { Product } from "@/lib/catalog";
import { compact } from "@/lib/catalog";

export function ProductImage({ product, size = "md" }: { product: Product; size?: "sm" | "md" | "lg" }) {
  const text = { sm: "text-3xl", md: "text-6xl", lg: "text-[9rem]" }[size];
  if (product.image) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={product.image} alt={product.name} className="size-full object-cover" />;
  }
  return (
    <div className="relative grid size-full place-items-center overflow-hidden" style={{ background: product.color }}>
      <div className="absolute -right-6 -top-6 size-24 rounded-full bg-white/40" />
      <div className="absolute -bottom-8 -left-4 size-20 rounded-full bg-white/30" />
      <span className={`relative drop-shadow-[0_6px_6px_rgba(0,0,0,.15)] ${text}`} role="img" aria-label={product.name}>
        {product.emoji}
      </span>
    </div>
  );
}

export function Stars({ rating, reviews }: { rating: number; reviews?: number }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-600">
      <Star className="size-3.5 fill-amber-400 text-amber-400" />
      {rating.toFixed(1)}
      {reviews !== undefined && <span className="font-semibold text-slate-400">({compact(reviews)})</span>}
    </span>
  );
}

export function Breadcrumb({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav className="flex flex-wrap items-center gap-1 text-xs font-semibold text-slate-500" aria-label="Breadcrumb">
      <Link href="/" className="hover:text-ocean">Home</Link>
      {items.map((it) => (
        <span key={it.label} className="flex items-center gap-1">
          <ChevronRight className="size-3" />
          {it.href ? <Link href={it.href} className="hover:text-ocean">{it.label}</Link> : <span className="text-ink">{it.label}</span>}
        </span>
      ))}
    </nav>
  );
}

export function TrustBar() {
  const items = [
    { icon: ShieldCheck, title: "Age-wise picks", sub: "Toys for every stage", color: "text-mint" },
    { icon: Store, title: "Real local store", sub: "Visit & see before you buy", color: "text-coral" },
    { icon: Wallet, title: "Pay your way", sub: "Cash or UPI on delivery", color: "text-amber-500" },
    { icon: Truck, title: "Fast local delivery", sub: "Express delivery nearby", color: "text-ocean" },
  ];
  return (
    <div className="grid grid-cols-2 gap-4 rounded-3xl bg-sky-50 p-5 lg:grid-cols-4">
      {items.map(({ icon: Icon, title, sub, color }) => (
        <div key={title} className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-white shadow-sm"><Icon className={`size-6 ${color}`} /></span>
          <span className="leading-tight">
            <b className="block text-sm">{title}</b>
            <span className="text-xs text-slate-500">{sub}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

export function SectionTitle({ icon, title, href }: { icon?: React.ReactNode; title: string; href?: string }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <h2 className="flex items-center gap-2 font-display text-2xl font-semibold sm:text-3xl">{icon}{title}</h2>
      {href && (
        <Link href={href} className="flex items-center gap-1 text-sm font-extrabold text-ocean hover:underline">
          View all <ChevronRight className="size-4" />
        </Link>
      )}
    </div>
  );
}

export function EmptyState({ emoji, title, text, action }: { emoji: string; title: string; text: string; action?: React.ReactNode }) {
  return (
    <div className="rounded-3xl border-2 border-dashed border-slate-200 bg-white px-6 py-16 text-center">
      <div className="text-6xl">{emoji}</div>
      <h2 className="mt-4 font-display text-2xl font-semibold">{title}</h2>
      <p className="mx-auto mt-2 max-w-sm text-slate-500">{text}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
