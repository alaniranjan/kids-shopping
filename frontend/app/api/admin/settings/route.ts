import { isAdmin, json } from "@/lib/server/auth";
import { readDb, updateDb } from "@/lib/server/db";
import { cleanCharges } from "@/lib/pricing";

export async function GET() {
  if (!(await isAdmin())) return json({ error: "Admin login required." }, 401);
  return json({ charges: (await readDb()).charges });
}

// Save delivery fee and surge charge settings. New orders use them straight away.
export async function PUT(req: Request) {
  if (!(await isAdmin())) return json({ error: "Admin login required." }, 401);
  const body = await req.json().catch(() => ({}));
  const result = await updateDb((db) => {
    const c = cleanCharges(body, db.charges);
    if ("error" in c) return c;
    db.charges = c;
    return { charges: c };
  });
  return "error" in result ? json(result, 400) : json(result);
}
