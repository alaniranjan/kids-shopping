import { after } from "next/server";
import { isAdmin, json } from "@/lib/server/auth";
import { deliver, queueOrderMessages } from "@/lib/server/whatsapp";
import { newId, updateDb, type OrderStatus, type PaymentStatus } from "@/lib/server/db";
import { moveStock, refundedSoFar } from "@/lib/server/orders";

const STATUSES: OrderStatus[] = ["placed", "confirmed", "packed", "ready", "completed", "cancelled"];
const PAY: PaymentStatus[] = ["pending", "paid", "refunded"];

// Change an order's status and/or payment status. Payments and refunds are recorded as transactions.
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) return json({ error: "Admin login required." }, 401);
  const { id } = await params;
  const b = await req.json().catch(() => ({}));
  const note = String(b.note ?? "").slice(0, 200);

  const result = await updateDb((db) => {
    const o = db.orders.find((x) => x.id === id);
    if (!o) return { error: "Order not found.", code: 404 };
    const now = new Date().toISOString();
    const events: string[] = [];
    if (b.status !== undefined) {
      if (!STATUSES.includes(b.status)) return { error: "Unknown status.", code: 400 };
      if (b.status !== o.status) {
        // Cancelling puts the units back in stock; un-cancelling takes them out again.
        if (b.status === "cancelled") moveStock(db, o.items, 1);
        else if (o.status === "cancelled") moveStock(db, o.items, -1);
        if (b.status === "cancelled") { o.cancelledBy = "admin"; o.cancelReason = note || undefined; }
        else if (o.status === "cancelled") { o.cancelledBy = undefined; o.cancelReason = undefined; }
        const wasCancelled = o.status === "cancelled";
        o.status = b.status;
        o.history.push({ at: now, status: b.status, by: "admin", note });
        events.push(wasCancelled && b.status !== "cancelled" ? "placed_again" : b.status);
      }
    }
    if (b.paymentStatus !== undefined) {
      if (!PAY.includes(b.paymentStatus)) return { error: "Unknown payment status.", code: 400 };
      if (b.paymentStatus !== o.paymentStatus) {
        if (b.paymentStatus === "refunded" && o.paymentStatus !== "paid") return { error: "Only a paid order can be refunded.", code: 400 };
        if (b.paymentStatus === "pending" && o.paymentStatus === "paid") return { error: "To reverse a payment, mark it refunded.", code: 400 };
        // A whole-order refund pays back only what returns have not refunded already.
        const amount = b.paymentStatus === "refunded" ? o.total - refundedSoFar(db, o) : o.total;
        if (amount <= 0) return { error: "This order has already been fully refunded.", code: 400 };
        o.paymentStatus = b.paymentStatus;
        o.history.push({ at: now, status: b.paymentStatus, by: "admin", note });
        if (b.paymentStatus !== "pending") events.push(b.paymentStatus);
        if (b.paymentStatus !== "pending") {
          const method = String(b.method ?? "").slice(0, 40) || o.payment;
          db.transactions.push({ id: newId("T"), orderId: o.id, customerId: o.customerId, type: b.paymentStatus === "paid" ? "payment" : "refund", amount, method, at: now, note });
        }
      }
    }
    // Tell the customer on WhatsApp (recorded in the admin message log).
    const notify = events.flatMap((e) => queueOrderMessages(db, o, e));
    return { order: o, notify };
  });
  if ("error" in result) return json({ error: result.error }, result.code);
  after(() => deliver(result.notify));
  return json({ order: result.order });
}
