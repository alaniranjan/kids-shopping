import { notFound } from "next/navigation";
import { Check } from "lucide-react";
import { ageLabel, categoryName, findBySlug, rupees } from "@/lib/catalog";
import { publishedProducts } from "@/lib/server/products";
import { BuyBox, Gallery } from "@/components/ProductActions";
import ProductRail from "@/components/ProductRail";
import { Breadcrumb, SectionTitle, Stars, TrustBar } from "@/components/ui";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const p = findBySlug(await publishedProducts(), (await params).slug);
  return { title: p ? `${p.name} | Little Factory` : "Product | Little Factory" };
}

export default async function ProductPage({ params }: Props) {
  const PRODUCTS = await publishedProducts();
  const product = findBySlug(PRODUCTS, (await params).slug);
  if (!product) notFound();

  const related = PRODUCTS.filter((p) => p.category === product.category && p.id !== product.id).slice(0, 10);
  const highlights = [
    `Suitable for ${ageLabel(product.age).toLowerCase()}`,
    `Category: ${categoryName(product.category)}`,
    `Brand: ${product.brand}`,
    "See it in our store before you buy",
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <Breadcrumb items={[{ label: categoryName(product.category), href: `/products?category=${product.category}` }, { label: product.name }]} />

      <div className="mt-5 grid gap-10 lg:grid-cols-2">
        <Gallery product={product} />

        <div>
          <p className="text-sm font-extrabold uppercase tracking-wider text-ocean">{product.brand}</p>
          <h1 className="mt-1 font-display text-3xl font-semibold sm:text-4xl">{product.name}</h1>
          <div className="mt-2"><Stars rating={product.rating} reviews={product.reviews} /></div>

          <div className="mt-4 flex flex-wrap items-baseline gap-3">
            <span className="text-3xl font-black">{rupees(product.price)}</span>
            {product.mrp > product.price && (
              <>
                <span className="text-lg text-slate-400 line-through">{rupees(product.mrp)}</span>
                <span className="rounded-full bg-mint px-2.5 py-0.5 text-sm font-black text-white">{product.discount}% OFF</span>
              </>
            )}
          </div>
          <p className="text-xs text-slate-500">Inclusive of all taxes</p>

          <span className="mt-3 inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-800">
            Age {ageLabel(product.age)}
          </span>

          <div className="mt-6"><BuyBox product={product} /></div>

          <div className="mt-6 rounded-3xl bg-white p-5 shadow-sm">
            <h2 className="font-display text-lg font-semibold">Highlights</h2>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              {highlights.map((h) => <li key={h} className="flex gap-2"><Check className="size-4 shrink-0 text-mint" />{h}</li>)}
            </ul>
            {product.sample && (
              <p className="mt-4 rounded-xl bg-amber-50 p-3 text-xs font-semibold text-amber-800">
                Sample listing — product details and photos will be updated by the store.
              </p>
            )}
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-14">
          <SectionTitle title="You may also like" href={`/products?category=${product.category}`} />
          <ProductRail products={related} />
        </section>
      )}
      <div className="mt-12"><TrustBar /></div>
    </div>
  );
}
