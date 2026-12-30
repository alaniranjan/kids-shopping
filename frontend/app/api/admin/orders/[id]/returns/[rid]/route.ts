import { isAdmin, json } from "@/lib/server/auth";
import { after } from "next/server";
import { updateDb } from "@/lib/server/db";
import { deliver, queueOrderMessages } from "@/lib/server/whatsapp";
import { actOnReturn } from "@/lib/server/orders";

// Approve, reject or complete a return / exchange request.
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string; rid: string }> }) {
  if (!(await isAdmin())) return json({ error: "Admin login required." }, 401);
  const { id, rid } = await params;
  const b = await req.json().catch(() => ({}));
  const result = await updateDb((db) => {
    const o = db.orders.find((x) => x.id === id);
    if (!o) return { error: "Order not found.", code: 404 };
    const r = actOnReturn(db, o, rid, b);
    return "error" in r ? r : { ...r, notify: queueOrderMessages(db, o, `return_${r.request.status}`, r.request) };
  });
  if ("error" in result) return json({ error: result.error }, result.code);
  after(() => deliver(result.notify));
  const { notify: _sent, ...body } = result; // eslint-disable-line @typescript-eslint/no-unused-vars
  return json(body);
}
