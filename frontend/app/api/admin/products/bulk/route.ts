import { isAdmin, json } from "@/lib/server/auth";
import { updateDb } from "@/lib/server/db";

// Publish / unpublish / mark in or out of stock for many products at once.
export async function POST(req: Request) {
  if (!(await isAdmin())) return json({ error: "Admin login required." }, 401);
  const { ids, published, inStock } = await req.json().catch(() => ({}));
  if (!Array.isArray(ids) || !ids.length) return json({ error: "Select at least one product." }, 400);
  const set = new Set(ids.map(String));
  const changed = await updateDb((db) => {
    let n = 0;
    for (const p of db.products) {
      if (!set.has(p.id)) continue;
      if (typeof published === "boolean") p.published = published;
      if (typeof inStock === "boolean") { p.inStock = inStock; if (!inStock && p.stock !== undefined) p.stock = 0; }
      n++;
    }
    return n;
  });
  return json({ changed });
}
