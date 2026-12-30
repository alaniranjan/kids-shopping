import { isAdmin, json } from "@/lib/server/auth";
import { readDb } from "@/lib/server/db";

// Small, fast check the admin panel polls every few seconds to spot new orders and customers.
export async function GET() {
  if (!(await isAdmin())) return json({ error: "Admin login required." }, 401);
  const db = await readDb();
  const names = new Map(db.customers.map((c) => [c.id, c.name]));
  const latest = db.orders.slice(-5).reverse().map((o) => ({ id: o.id, total: o.total, customerName: names.get(o.customerId) ?? "—", createdAt: o.createdAt }));
  const returns = db.orders.flatMap((o) => (o.returns ?? []).map((r) => ({ id: r.id, orderId: o.id, kind: r.kind, by: r.by, customerName: names.get(o.customerId) ?? "—", createdAt: r.createdAt })));
  const lastReturn = returns.sort((a, b) => a.createdAt.localeCompare(b.createdAt)).at(-1) ?? null;
  const cancels = db.orders.filter((o) => o.cancelledBy === "customer").map((o) => ({ id: o.id, customerName: names.get(o.customerId) ?? "—", at: o.history.at(-1)?.at ?? "" }));
  return json({
    lastReturn,
    cancelledByCustomer: cancels.length,
    lastCancel: cancels.sort((a, b) => a.at.localeCompare(b.at)).at(-1) ?? null,
    orders: db.orders.length,
    customers: db.customers.length,
    lastOrderId: db.orders.at(-1)?.id ?? null,
    // Changes whenever an order, customer, payment or login happens.
    stamp: [db.orders.length, db.customers.length, db.transactions.length, db.orders.reduce((n, o) => n + o.history.length, 0), db.customers.reduce((n, c) => n + (c.loginCount ?? 0), 0)].join(":"),
    latest,
  });
}
