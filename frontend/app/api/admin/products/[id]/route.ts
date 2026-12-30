import { isAdmin, json } from "@/lib/server/auth";
import { updateDb } from "@/lib/server/db";
import { cleanProduct } from "@/lib/server/product-input";

// Edit a product (any fields; missing fields keep their current value).
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) return json({ error: "Admin login required." }, 401);
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const result = await updateDb((db) => {
    const i = db.products.findIndex((p) => p.id === id);
    if (i < 0) return { error: "Product not found." };
    const p = cleanProduct(body, db.products[i], db.products);
    if ("error" in p) return p;
    db.products[i] = p;
    return { product: p };
  });
  return "error" in result ? json(result, 400) : json(result);
}

// Delete a product. Past orders keep their copy of its name and price.
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) return json({ error: "Admin login required." }, 401);
  const { id } = await params;
  const removed = await updateDb((db) => {
    const before = db.products.length;
    db.products = db.products.filter((p) => p.id !== id);
    return before !== db.products.length;
  });
  return removed ? json({ ok: true }) : json({ error: "Product not found." }, 404);
}
