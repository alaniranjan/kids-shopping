// Cancelling, returns and exchanges. Every function runs inside updateDb and changes `db` in place.
import { newId, type Db, type DbOrder } from "@/lib/server/db";
import { canCancel, canRequestReturn, formatNo, RETURN_PREFIX, RETURN_REASONS, returnable, type ReturnItem, type ReturnRequest } from "@/lib/returns";

type Fail = { error: string; code: number };
const fail = (error: string, code = 400): Fail => ({ error, code });

/** Put units back in stock (sign 1) or take them out (sign -1). */
export function moveStock(db: Db, items: { id: string; qty: number }[], sign: 1 | -1) {
  for (const it of items) {
    const p = db.products.find((x) => x.id === it.id);
    if (p && p.stock !== undefined) { p.stock = Math.max(0, p.stock + sign * it.qty); p.inStock = p.stock > 0; }
  }
}

/** Money already refunded for this order (whole-order refunds and returns). */
export const refundedSoFar = (db: Db, o: DbOrder) => db.transactions.filter((t) => t.orderId === o.id && t.type === "refund").reduce((s, t) => s + t.amount, 0);

/** Customer cancels their own order (only before it is packed). */
export function cancelByCustomer(db: Db, o: DbOrder, reason: string) {
  if (!canCancel(o)) return fail(o.status === "cancelled" ? "This order is already cancelled." : "This order is already packed, so it can't be cancelled here. Please message the store.");
  const now = new Date().toISOString();
  moveStock(db, o.items, 1);
  o.status = "cancelled";
  o.cancelledBy = "customer";
  o.cancelReason = reason;
  o.history.push({ at: now, status: "cancelled", by: "customer", note: reason });
  return { order: o };
}

/** A customer (within the return window) or the admin (any time after delivery) asks for a return or exchange. */
export function createReturn(db: Db, o: DbOrder, b: Record<string, unknown>, by: "customer" | "admin") {
  if (o.status !== "completed") return fail("Returns and exchanges are possible only after the order is delivered.");
  if (by === "customer" && !canRequestReturn(o)) return fail("The return window for this order has closed. Please message the store.");
  const kind = b.kind === "exchange" ? "exchange" : b.kind === "return" ? "return" : null;
  if (!kind) return fail("Please choose return or exchange.");
  const reason = String(b.reason ?? "").slice(0, 80);
  if (by === "customer" ? !RETURN_REASONS.includes(reason) : !reason.trim()) return fail("Please choose a reason.");

  const left = returnable(o);
  const items: ReturnItem[] = [];
  for (const l of Array.isArray(b.items) ? b.items : []) {
    const it = left.find((x) => x.id === String(l?.id));
    const qty = Math.floor(Number(l?.qty));
    if (!it) return fail("One of the chosen items can't be returned (it may already be in another request).");
    if (!(qty >= 1 && qty <= it.qty)) return fail(`You can return up to ${it.qty} of ${it.name}.`);
    if (!items.some((x) => x.id === it.id)) items.push({ ...it, qty });
  }
  if (!items.length) return fail("Please choose at least one item.");

  const now = new Date().toISOString();
  db.returnSeq = (db.returnSeq ?? 0) + 1;
  const r: ReturnRequest = {
    id: formatNo(RETURN_PREFIX, db.returnSeq), kind, items, reason, note: String(b.note ?? "").trim().slice(0, 300),
    status: "requested", by, createdAt: now, updatedAt: now,
  };
  (o.returns ??= []).push(r);
  o.history.push({ at: now, status: kind === "return" ? "Return requested" : "Exchange requested", by, note: `${r.id} · ${reason}` });
  return { order: o, request: r };
}

/** Admin moves a request on: approve, reject, or complete (refund / replacement sent). */
export function actOnReturn(db: Db, o: DbOrder, rid: string, b: Record<string, unknown>) {
  const r = o.returns?.find((x) => x.id === rid);
  if (!r) return fail("Return request not found.", 404);
  const action = String(b.action ?? "");
  const note = String(b.note ?? "").trim().slice(0, 200);
  const now = new Date().toISOString();
  const what = r.kind === "return" ? "Return" : "Exchange";

  if (action === "approve") {
    if (r.status !== "requested") return fail("Only a new request can be approved.");
    r.status = "approved";
  } else if (action === "reject") {
    if (r.status !== "requested" && r.status !== "approved") return fail("This request is already closed.");
    r.status = "rejected";
  } else if (action === "complete") {
    if (r.status !== "requested" && r.status !== "approved") return fail("This request is already closed.");
    if (r.kind === "exchange") {
      // The replacement goes out of stock now.
      for (const it of r.items) {
        const p = db.products.find((x) => x.id === it.id);
        if (p?.stock !== undefined && p.stock < it.qty) return fail(`Only ${p.stock} of ${it.name} in stock for the replacement. Add stock first, or reject this and make a refund return.`);
      }
      moveStock(db, r.items, -1);
    } else {
      const due = r.items.reduce((s, it) => s + it.price * it.qty, 0);
      const amount = o.paymentStatus === "paid" ? Math.max(0, Math.min(due, o.total - refundedSoFar(db, o))) : 0;
      r.refundAmount = amount;
      if (amount > 0) {
        db.transactions.push({ id: newId("T"), orderId: o.id, customerId: o.customerId, type: "refund", amount, method: String(b.method ?? "").slice(0, 40) || o.payment, at: now, note: `Refund for return ${r.id}` });
        if (refundedSoFar(db, o) >= o.total) o.paymentStatus = "refunded";
      }
    }
    // Returned units go back on the shelf only if they can be sold again.
    if (b.restock === true) { moveStock(db, r.items, 1); r.restocked = true; }
    r.status = "completed";
  } else return fail("Unknown action.");

  r.updatedAt = now;
  if (note) r.adminNote = note;
  const done = r.kind === "exchange" ? "replacement sent" : r.refundAmount ? `refunded ₹${r.refundAmount}` : "completed";
  o.history.push({ at: now, status: `${what} ${action === "complete" ? done : r.status}`, by: "admin", note: [r.id, note].filter(Boolean).join(" · ") });
  return { order: o, request: r };
}
