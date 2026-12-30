import { isAdmin, json } from "@/lib/server/auth";
import { updateDb } from "@/lib/server/db";
import { cleanProduct, parseCsv } from "@/lib/server/product-input";

// Upload product data as CSV. Rows with an existing id update that product; rows without an id add new products.
// Nothing is saved if any row has an error.
export async function POST(req: Request) {
  if (!(await isAdmin())) return json({ error: "Admin login required." }, 401);
  const text = await req.text();
  if (text.length > 5_000_000) return json({ error: "File is too large (max 5 MB)." }, 400);
  const rows = parseCsv(text);
  if (!rows.length) return json({ error: "The file has no product rows. The first line must be the column names." }, 400);
  if (rows.length > 5000) return json({ error: "At most 5000 rows per upload." }, 400);

  const result = await updateDb((db) => {
    const work = structuredClone(db.products);
    const errors: string[] = [];
    let added = 0, updated = 0;
    rows.forEach((row, i) => {
      const id = row.id?.trim();
      const idx = id ? work.findIndex((p) => p.id === id) : -1;
      if (id && idx < 0) { errors.push(`Row ${i + 2}: no product with id ${id}. Leave id empty to add a new product.`); return; }
      const input = Object.fromEntries(Object.entries(row).filter(([, v]) => v !== ""));
      const p = cleanProduct(input, idx >= 0 ? work[idx] : undefined, work);
      if ("error" in p) { errors.push(`Row ${i + 2}: ${p.error}`); return; }
      if (idx >= 0) { work[idx] = p; updated++; } else { work.push(p); added++; }
    });
    if (errors.length) return { errors: errors.slice(0, 20), errorCount: errors.length };
    db.products = work;
    return { added, updated };
  });
  return "errors" in result ? json(result, 400) : json(result);
}
