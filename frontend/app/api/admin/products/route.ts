import { isAdmin, json } from "@/lib/server/auth";
import { readDb, updateDb } from "@/lib/server/db";
import { cleanProduct } from "@/lib/server/product-input";

// Master catalogue: every product, published or not.
export async function GET() {
  if (!(await isAdmin())) return json({ error: "Admin login required." }, 401);
  return json({ products: (await readDb()).products });
}

// Add a product.
export async function POST(req: Request) {
  if (!(await isAdmin())) return json({ error: "Admin login required." }, 401);
  const body = await req.json().catch(() => ({}));
  const result = await updateDb((db) => {
    const p = cleanProduct(body, undefined, db.products);
    if ("error" in p) return p;
    db.products.push(p);
    return { product: p };
  });
  return "error" in result ? json(result, 400) : json(result, 201);
}
