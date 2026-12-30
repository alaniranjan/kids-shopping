import { AGES, CATEGORIES, type Product } from "@/lib/catalog";

const COLORS = ["#FFE8A3", "#CDE7FF", "#D9F5DD", "#FFD9E1", "#E8DDFF", "#FFE2C6", "#D2F4F1", "#F9E1FF"];
const bool = (v: unknown, dflt: boolean) =>
  v === undefined || v === "" ? dflt : v === true || ["true", "yes", "1", "y"].includes(String(v).toLowerCase());
export const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

// Check and clean product fields from the admin form or a CSV row. Returns a product or an error.
export function cleanProduct(input: Record<string, unknown>, existing: Product | undefined, all: Product[]): Product | { error: string } {
  const get = (k: keyof Product) => (input[k] === undefined ? existing?.[k] : input[k]);
  const name = String(get("name") ?? "").trim().slice(0, 120);
  if (!name) return { error: "Product name is required." };
  const category = String(get("category") ?? "").trim();
  if (!CATEGORIES.some((c) => c.slug === category)) return { error: `"${name}": unknown category "${category}". Use one of: ${CATEGORIES.map((c) => c.slug).join(", ")}.` };
  const age = String(get("age") ?? "3-5").trim();
  if (!AGES.some((a) => a.id === age)) return { error: `"${name}": unknown age group "${age}". Use one of: ${AGES.map((a) => a.id).join(", ")}.` };
  const price = Math.round(Number(get("price")));
  if (!(price > 0)) return { error: `"${name}": price must be a number above 0.` };
  let mrp = Math.round(Number(get("mrp") ?? price));
  if (!(mrp >= price)) mrp = price;
  const rawStock = get("stock");
  const stock = rawStock === undefined || rawStock === "" ? undefined : Math.floor(Number(rawStock));
  if (stock !== undefined && !(stock >= 0 && stock <= 1_000_000)) return { error: `"${name}": stock must be a whole number, 0 or more.` };
  const image = String(get("image") ?? "").trim();
  if (image && !/^\/(products|uploads)\/[\w.-]+$/.test(image) && !/^https:\/\//.test(image)) return { error: `"${name}": image must be an uploaded photo or an https:// link.` };

  let slug = existing?.slug ?? slugify(name);
  if (!existing) { const base = slug; let n = 2; while (all.some((p) => p.slug === slug)) slug = `${base}-${n++}`; }
  const nextId = () => "LF" + String(Math.max(0, ...all.map((p) => Number(p.id.replace(/\D/g, "")) || 0)) + 1).padStart(4, "0");

  return {
    id: existing?.id ?? nextId(),
    slug,
    name,
    category,
    brand: String(get("brand") ?? "Little Factory").trim().slice(0, 60) || "Little Factory",
    age,
    price,
    mrp,
    discount: mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0,
    rating: existing?.rating ?? 0,
    reviews: existing?.reviews ?? 0,
    emoji: String(get("emoji") ?? CATEGORIES.find((c) => c.slug === category)!.emoji).slice(0, 8),
    color: existing?.color ?? COLORS[all.length % COLORS.length],
    stock,
    // With a stock count, availability follows it; without one, use the in-stock tick.
    inStock: stock !== undefined ? stock > 0 : bool(get("inStock"), true),
    bestseller: bool(get("bestseller"), false),
    isNew: bool(get("isNew"), !existing),
    published: bool(get("published"), false),
    image: image || undefined,
    description: String(get("description") ?? "").trim().slice(0, 2000) || undefined,
    ...(existing?.sample && !input.name ? { sample: true } : {}),
  };
}

export const CSV_COLUMNS = ["id", "name", "category", "brand", "age", "price", "mrp", "stock", "inStock", "published", "bestseller", "isNew", "image", "description"] as const;

export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((c) => c.trim())) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim())) rows.push(row);
  const [head, ...body] = rows;
  if (!head) return [];
  const keys = head.map((h) => h.trim().replace(/^\uFEFF/, ""));
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? "").trim()])));
}

export function toCsv(products: Product[]) {
  const esc = (v: unknown) => {
    const s = v === undefined || v === null ? "" : String(v);
    return /[",\n\r]/.test(s) || /^[=+\-@]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [CSV_COLUMNS.join(","), ...products.map((p) => CSV_COLUMNS.map((k) => esc(k === "published" ? p.published !== false : p[k])).join(","))].join("\n");
}
