import Image from "next/image";
import Link from "next/link";
import { Flame, Sparkles, Trophy } from "lucide-react";
import { AGES, CATEGORIES } from "@/lib/catalog";
import { publishedProducts } from "@/lib/server/products";
import HeroSlider from "@/components/HeroSlider";
import ProductRail from "@/components/ProductRail";
import ProductCard from "@/components/ProductCard";
import DeliveryBanner from "@/components/DeliveryBanner";
import { SectionTitle, TrustBar } from "@/components/ui";

const AGE_COLORS = ["bg-orange-100", "bg-lime-100", "bg-pink-100", "bg-amber-100", "bg-sky-100"];

const STORE_PHOTOS = [
  { src: "/images/educational-games.jpg", title: "Learn & Play", text: "Board games, puzzles and activity kits", href: "/products?category=learning-stem,puzzles,board-games" },
  { src: "/images/dolls-cars-toys.jpg", title: "Dolls & Toy Favourites", text: "Dolls, pretend play, toy cars and gifts", href: "/products?category=dolls,pretend-play" },
  { src: "/images/rc-vehicles.jpg", title: "RC Cars & Vehicles", text: "Remote-control cars, boats and drones", href: "/products?category=remote-control" },
];

export default async function Home() {
  const PRODUCTS = await publishedProducts();
  const bestsellers = PRODUCTS.filter((p) => p.bestseller && p.inStock).slice(0, 15);
  const deals = [...PRODUCTS].filter((p) => p.inStock).sort((a, b) => b.discount - a.discount || b.reviews - a.reviews).slice(0, 10);
  const fresh = PRODUCTS.filter((p) => p.isNew && p.inStock).slice(0, 10);

  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 py-6">
      <HeroSlider />

      {/* Categories */}
      <section>
        <SectionTitle title="Shop by category" href="/products" />
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {CATEGORIES.map((c) => (
            <Link key={c.slug} href={`/products?category=${c.slug}`} className={`group flex flex-col items-center gap-2 rounded-3xl ${c.tint} px-2 pb-4 pt-5 text-center transition hover:-translate-y-1 hover:shadow-lg`}>
              <span className="text-5xl transition group-hover:scale-110 group-hover:-rotate-6">{c.emoji}</span>
              <span className="text-sm font-extrabold leading-tight">{c.name}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Shop by age */}
      <section className="flex flex-col gap-4 rounded-[32px] bg-white p-5 shadow-sm lg:flex-row lg:items-center">
        <div className="flex items-center gap-3 lg:w-56 lg:shrink-0">
          <span className="text-5xl">🎈</span>
          <div>
            <h2 className="font-display text-2xl font-semibold">Shop by age</h2>
            <p className="text-sm text-slate-500">Perfect toys for every stage</p>
          </div>
        </div>
        <div className="grid flex-1 grid-cols-2 gap-3 sm:grid-cols-5">
          {AGES.map((a, k) => (
            <Link key={a.id} href={`/products?age=${a.id}`} className={`flex items-center justify-center gap-2 rounded-full ${AGE_COLORS[k]} px-3 py-3 text-sm font-extrabold transition hover:ring-2 hover:ring-ink`}>
              <span className="text-2xl">{a.face}</span>{a.label}
            </Link>
          ))}
        </div>
      </section>

      <section>
        <SectionTitle icon={<Trophy className="size-7 text-amber-500" />} title="Bestsellers parents love" href="/products?sort=popular" />
        <ProductRail products={bestsellers} />
      </section>

      <DeliveryBanner />

      <section>
        <SectionTitle icon={<Flame className="size-7 text-coral" />} title="Top deals" href="/products?sort=discount" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {deals.map((p) => <ProductCard key={p.id} product={p} />)}
        </div>
      </section>

      {/* Real store photos */}
      <section>
        <SectionTitle title="A peek inside our store" />
        <div className="grid gap-4 md:grid-cols-3">
          {STORE_PHOTOS.map((s) => (
            <Link key={s.src} href={s.href} className="group relative h-72 overflow-hidden rounded-[28px]">
              <Image src={s.src} alt={s.title} fill sizes="(min-width: 768px) 33vw, 100vw" className="object-cover transition duration-500 group-hover:scale-105" />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/90 to-transparent p-5 pt-16 text-white">
                <h3 className="font-display text-xl font-semibold">{s.title}</h3>
                <p className="text-sm text-white/80">{s.text}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <SectionTitle icon={<Sparkles className="size-7 text-ocean" />} title="New arrivals" href="/products?sort=new" />
        <ProductRail products={fresh} />
      </section>

      <TrustBar />
    </div>
  );
}
