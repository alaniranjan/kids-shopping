import { isAdmin, json } from "@/lib/server/auth";
import { readDb, updateDb } from "@/lib/server/db";
import { cleanDelivery } from "@/lib/delivery";

export async function GET() {
  if (!(await isAdmin())) return json({ error: "Admin login required." }, 401);
  return json({ delivery: (await readDb()).delivery });
}

// Save delivery zones, store pin and store hours. The shop uses them straight away.
export async function PUT(req: Request) {
  if (!(await isAdmin())) return json({ error: "Admin login required." }, 401);
  const body = await req.json().catch(() => ({}));
  const result = await updateDb((db) => {
    const d = cleanDelivery(body, db.delivery);
    if ("error" in d) return d;
    db.delivery = d;
    return { delivery: d };
  });
  return "error" in result ? json(result, 400) : json(result);
}
