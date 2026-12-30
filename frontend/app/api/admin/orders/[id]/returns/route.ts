import { isAdmin, json } from "@/lib/server/auth";
import { after } from "next/server";
import { updateDb } from "@/lib/server/db";
import { deliver, queueOrderMessages } from "@/lib/server/whatsapp";
import { createReturn } from "@/lib/server/orders";

// The admin opens a return or exchange for a customer (e.g. asked on WhatsApp or at the store).
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) return json({ error: "Admin login required." }, 401);
  const { id } = await params;
  const b = await req.json().catch(() => ({}));
  const result = await updateDb((db) => {
    const o = db.orders.find((x) => x.id === id);
    if (!o) return { error: "Order not found.", code: 404 };
    const r = createReturn(db, o, b, "admin");
    return "error" in r ? r : { ...r, notify: queueOrderMessages(db, o, "return_requested", r.request) };
  });
  if ("error" in result) return json({ error: result.error }, result.code);
  after(() => deliver(result.notify));
  const { notify: _sent, ...body } = result; // eslint-disable-line @typescript-eslint/no-unused-vars
  return json(body, 201);
}
