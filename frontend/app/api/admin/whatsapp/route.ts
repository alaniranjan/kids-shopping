import { isAdmin, json } from "@/lib/server/auth";
import { readDb, updateDb } from "@/lib/server/db";
import { cleanWhatsApp, publicWhatsApp } from "@/lib/server/whatsapp";

// WhatsApp settings (the access token is never sent back) and the message log, newest first.
// ?order=ORT001 → only that order's messages.
export async function GET(req: Request) {
  if (!(await isAdmin())) return json({ error: "Admin login required." }, 401);
  const db = await readDb();
  const order = new URL(req.url).searchParams.get("order");
  const list = (order ? db.messages.filter((m) => m.orderId === order) : db.messages).slice(-400).reverse();
  return json({ settings: publicWhatsApp(db.whatsapp), messages: list });
}

export async function PUT(req: Request) {
  if (!(await isAdmin())) return json({ error: "Admin login required." }, 401);
  const body = await req.json().catch(() => ({}));
  const result = await updateDb((db) => {
    const s = cleanWhatsApp(body, db.whatsapp);
    if ("error" in s) return s;
    db.whatsapp = s;
    return { settings: publicWhatsApp(s) };
  });
  return "error" in result ? json(result, 400) : json(result);
}
