import { currentCustomer, json } from "@/lib/server/auth";
import { after } from "next/server";
import { updateDb } from "@/lib/server/db";
import { deliver, queueOrderMessages } from "@/lib/server/whatsapp";
import { cancelByCustomer } from "@/lib/server/orders";
import { CANCEL_REASONS } from "@/lib/returns";

// The logged-in customer cancels one of their own orders (before it is packed).
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const me = await currentCustomer();
  if (!me) return json({ error: "Please log in." }, 401);
  const { id } = await params;
  const b = await req.json().catch(() => ({}));
  const reason = CANCEL_REASONS.includes(String(b.reason)) ? String(b.reason) : "";
  if (!reason) return json({ error: "Please choose a reason." }, 400);
  const result = await updateDb((db) => {
    const o = db.orders.find((x) => x.id === id && x.customerId === me.id);
    if (!o) return { error: "Order not found.", code: 404 };
    const r = cancelByCustomer(db, o, reason);
    return "error" in r ? r : { ...r, notify: queueOrderMessages(db, o, "cancelled") };
  });
  if ("error" in result) return json({ error: result.error }, result.code);
  after(() => deliver(result.notify));
  const { notify: _sent, ...body } = result; // eslint-disable-line @typescript-eslint/no-unused-vars
  return json(body);
}
