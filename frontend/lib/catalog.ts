export type Product = {
  id: string;
  slug: string;
  name: string;
  category: string;
  brand: string;
  age: string;
  price: number;
  mrp: number;
  discount: number;
  rating: number;
  reviews: number;
  emoji: string;
  color: string;
  inStock: boolean;
  bestseller: boolean;
  isNew: boolean;
  sample?: boolean;
  image?: string; // photo path, e.g. /products/teddy-bear.jpg or /uploads/abc.jpg
  description?: string;
  published?: boolean; // only published products are shown to customers
  stock?: number; // units available; orders reduce it, inStock is false at 0
};

export type Category = { slug: string; name: string; emoji: string; tint: string };

export const CATEGORIES: Category[] = [
  { slug: "building-blocks", name: "Building Blocks", emoji: "🧱", tint: "bg-amber-100" },
  { slug: "remote-control", name: "Remote Control", emoji: "🏎️", tint: "bg-sky-100" },
  { slug: "puzzles", name: "Puzzles", emoji: "🧩", tint: "bg-lime-100" },
  { slug: "soft-toys", name: "Soft Toys", emoji: "🧸", tint: "bg-orange-100" },
  { slug: "art-craft", name: "Art & Craft", emoji: "🎨", tint: "bg-violet-100" },
  { slug: "pretend-play", name: "Pretend Play", emoji: "🍳", tint: "bg-rose-100" },
  { slug: "baby-toddler", name: "Baby & Toddler", emoji: "🍼", tint: "bg-pink-100" },
  { slug: "outdoor-games", name: "Outdoor Games", emoji: "⚽", tint: "bg-emerald-100" },
  { slug: "dolls", name: "Dolls", emoji: "👸", tint: "bg-fuchsia-100" },
  { slug: "board-games", name: "Board Games", emoji: "🎲", tint: "bg-indigo-100" },
  { slug: "learning-stem", name: "Learning & STEM", emoji: "🔬", tint: "bg-cyan-100" },
  { slug: "ride-ons", name: "Ride-ons", emoji: "🚙", tint: "bg-yellow-100" },
];

export const AGES = [
  { id: "0-12m", label: "0 – 12 Months", face: "👶" },
  { id: "1-3", label: "1 – 3 Years", face: "🧒" },
  { id: "3-5", label: "3 – 5 Years", face: "👧" },
  { id: "6-8", label: "6 – 8 Years", face: "👦" },
  { id: "9+", label: "9+ Years", face: "🧑" },
];

export const PRICE_RANGES = [
  { id: "0-500", label: "Under ₹500", min: 0, max: 500 },
  { id: "501-1000", label: "₹501 – ₹1,000", min: 501, max: 1000 },
  { id: "1001-2000", label: "₹1,001 – ₹2,000", min: 1001, max: 2000 },
  { id: "2001-", label: "Above ₹2,000", min: 2001, max: Infinity },
];

export const brandsOf = (list: Product[]) => [...new Set(list.map((p) => p.brand))].sort();

// Top navigation groups (desktop menu bar)
export const NAV = [
  { label: "Toys", cats: ["building-blocks", "remote-control", "pretend-play", "dolls"] },
  { label: "Baby Toys", cats: ["baby-toddler", "soft-toys"] },
  { label: "Learning & STEM", cats: ["learning-stem", "puzzles", "art-craft"] },
  { label: "Outdoor Play", cats: ["outdoor-games", "ride-ons"] },
  { label: "Soft Toys", cats: ["soft-toys"] },
  { label: "Board Games", cats: ["board-games", "puzzles"] },
];

export const categoryName = (slug: string) => CATEGORIES.find((c) => c.slug === slug)?.name ?? slug;
export const ageLabel = (id: string) => AGES.find((a) => a.id === id)?.label ?? id;
export const findBySlug = (list: Product[], slug: string) => list.find((p) => p.slug === slug);
export const findById = (list: Product[], id: string) => list.find((p) => p.id === id);

export const rupees = (n: number) => "₹" + n.toLocaleString("en-IN");
export const compact = (n: number) => (n >= 1000 ? `${Math.round(n / 100) / 10}k+` : String(n));

export type Filters = {
  q?: string;
  category?: string[];
  age?: string[];
  price?: string[];
  brand?: string[];
  rating?: number;
  inStock?: boolean;
  sort?: string;
};

export function filterProducts(products: Product[], f: Filters): Product[] {
  const q = f.q?.trim().toLowerCase();
  const words = q ? q.split(/\s+/) : [];
  let list = products.filter((p) => {
    if (words.length) {
      const hay = `${p.name} ${categoryName(p.category)} ${p.brand}`.toLowerCase();
      if (!words.every((w) => hay.includes(w))) return false;
    }
    if (f.category?.length && !f.category.includes(p.category)) return false;
    if (f.age?.length && !f.age.includes(p.age)) return false;
    if (f.brand?.length && !f.brand.includes(p.brand)) return false;
    if (f.rating && p.rating < f.rating) return false;
    if (f.inStock && !p.inStock) return false;
    if (f.price?.length) {
      const ok = f.price.some((id) => {
        const r = PRICE_RANGES.find((x) => x.id === id);
        return r ? p.price >= r.min && p.price <= r.max : true;
      });
      if (!ok) return false;
    }
    return true;
  });
  switch (f.sort) {
    case "price-asc": list = [...list].sort((a, b) => a.price - b.price); break;
    case "price-desc": list = [...list].sort((a, b) => b.price - a.price); break;
    case "rating": list = [...list].sort((a, b) => b.rating - a.rating); break;
    case "discount": list = [...list].sort((a, b) => b.discount - a.discount); break;
    case "new": list = [...list].sort((a, b) => Number(b.isNew) - Number(a.isNew)); break;
    default: list = [...list].sort((a, b) => b.reviews - a.reviews); // popular
  }
  return list;
}
