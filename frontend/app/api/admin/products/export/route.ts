import { isAdmin } from "@/lib/server/auth";
import { readDb } from "@/lib/server/db";
import { toCsv } from "@/lib/server/product-input";

// Download the master catalogue as CSV (edit it in Excel/Sheets and upload it again).
export async function GET() {
  if (!(await isAdmin())) return new Response("Admin login required.", { status: 401 });
  return new Response("\uFEFF" + toCsv((await readDb()).products), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="little-factory-products.csv"' },
  });
}
