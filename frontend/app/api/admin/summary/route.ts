import { isAdmin, json, publicCustomer } from "@/lib/server/auth";
import { readDb } from "@/lib/server/db";
import { categoryName } from "@/lib/catalog";
import { openReturns } from "@/lib/returns";

// Everything the admin dashboard shows: totals, orders, transactions and customers.
export async function GET(req: Request) {
  if (!(await isAdmin())) return json({ error: "Admin login required." }, 401);
  const db = await readDb();
  const names = new Map(db.customers.map((c) => [c.id, c.name]));
  const live = db.orders.filter((o) => o.status !== "cancelled");
  const today = new Date().toISOString().slice(0, 10);
  // Money paid back (returns and refunds) comes off sales.
  const refunds = new Map<string, number>();
  for (const t of db.transactions) if (t.type === "refund") refunds.set(t.orderId, (refunds.get(t.orderId) ?? 0) + t.amount);
  const returnedOf = (o: (typeof db.orders)[number]) => refunds.get(o.id) ?? 0;
  const paid = db.transactions.reduce((s, t) => s + (t.type === "payment" ? t.amount : -t.amount), 0);

  // Reports cover the chosen period (7, 30 or 90 days).
  const days = [7, 30, 90].includes(Number(new URL(req.url).searchParams.get("days"))) ? Number(new URL(req.url).searchParams.get("days")) : 30;
  const byDay = new Map<string, { orders: number; sales: number }>();
  for (let i = days - 1; i >= 0; i--) byDay.set(new Date(Date.now() - i * 86400_000).toISOString().slice(0, 10), { orders: 0, sales: 0 });
  const inPeriod = live.filter((o) => byDay.has(o.createdAt.slice(0, 10)));
  for (const o of inPeriod) { const d = byDay.get(o.createdAt.slice(0, 10))!; d.orders++; d.sales += o.total; }

  const catOf = new Map(db.products.map((p) => [p.id, p.category]));
  const top = new Map<string, { id: string; name: string; qty: number; revenue: number }>();
  const byCat = new Map<string, { category: string; qty: number; revenue: number }>();
  const byPay = new Map<string, { method: string; orders: number; amount: number }>();
  for (const o of inPeriod) {
    for (const it of o.items) {
      const t = top.get(it.id) ?? { id: it.id, name: it.name, qty: 0, revenue: 0 };
      t.qty += it.qty; t.revenue += it.qty * it.price; top.set(it.id, t);
      const cat = categoryName(catOf.get(it.id) ?? "other");
      const c = byCat.get(cat) ?? { category: cat, qty: 0, revenue: 0 };
      c.qty += it.qty; c.revenue += it.qty * it.price; byCat.set(cat, c);
    }
    const pm = byPay.get(o.payment) ?? { method: o.payment, orders: 0, amount: 0 };
    pm.orders++; pm.amount += o.total; byPay.set(o.payment, pm);
  }
  const statusCounts = Object.fromEntries(["placed", "confirmed", "packed", "ready", "completed", "cancelled"].map((s) => [s, db.orders.filter((o) => o.status === s).length]));
  const periodSales = inPeriod.reduce((s, o) => s + o.total, 0);

  return json({
    stats: {
      totalSales: live.reduce((s, o) => s + o.total - returnedOf(o), 0),
      returnsOpen: db.orders.reduce((n, o) => n + openReturns(o).length, 0),
      refundsDue: db.orders.filter((o) => o.status === "cancelled" && o.paymentStatus === "paid").length,
      collected: paid,
      orders: db.orders.length,
      ordersToday: db.orders.filter((o) => o.createdAt.startsWith(today)).length,
      open: db.orders.filter((o) => !["completed", "cancelled"].includes(o.status)).length,
      customers: db.customers.length,
      products: db.products.length,
      published: db.products.filter((p) => p.published !== false).length,
    },
    daily: [...byDay].map(([day, v]) => ({ day, ...v })),
    report: {
      days,
      sales: periodSales,
      orders: inPeriod.length,
      avgOrder: inPeriod.length ? Math.round(periodSales / inPeriod.length) : 0,
      units: inPeriod.reduce((s, o) => s + o.items.reduce((a, it) => a + it.qty, 0), 0),
      delivery: inPeriod.filter((o) => o.mode === "delivery").length,
      pickup: inPeriod.filter((o) => o.mode === "pickup").length,
      topProducts: [...top.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 10),
      byCategory: [...byCat.values()].sort((a, b) => b.revenue - a.revenue),
      byPayment: [...byPay.values()].sort((a, b) => b.amount - a.amount),
      statusCounts,
      outOfStockCount: db.products.filter((p) => p.published !== false && p.stock === 0).length,
      lowStockCount: db.products.filter((p) => p.published !== false && p.stock !== undefined && p.stock > 0 && p.stock <= 5).length,
      lowStock: db.products.filter((p) => p.published !== false && p.stock !== undefined && p.stock <= 5)
        .sort((a, b) => (a.stock ?? 0) - (b.stock ?? 0)).slice(0, 15)
        .map((p) => ({ id: p.id, name: p.name, stock: p.stock, image: p.image })),
    },
    orders: [...db.orders].reverse().map((o) => ({ ...o, customerName: names.get(o.customerId) ?? "—" })),
    transactions: [...db.transactions].reverse().map((t) => ({ ...t, customerName: names.get(t.customerId) ?? "—" })),
    customers: [...db.customers].reverse().map((c) => {
      const mine = live.filter((o) => o.customerId === c.id);
      return { ...publicCustomer(c), orderCount: mine.length, spent: mine.reduce((s, o) => s + o.total - returnedOf(o), 0) };
    }),
  });
}
