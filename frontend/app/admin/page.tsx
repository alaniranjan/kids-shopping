"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, BarChart3, Bell, CircleAlert, ExternalLink, FileText, Home, IndianRupee, LogOut, Menu, Package, Receipt, RotateCcw, Search, Settings, ShoppingBag, MessageCircle, Store, Truck, Users, X, Zap } from "lucide-react";
import { KIND_LABEL, openReturns, RETURN_REASONS, RETURN_STATUS_LABEL, returnable, type ReturnKind, type ReturnRequest } from "@/lib/returns";
import { rupees } from "@/lib/catalog";
import { api, type Customer, type OrderStatus, type PaymentStatus, type ServerOrder } from "@/lib/auth-client";
import { DailySales, RankBars } from "@/components/admin/Charts";
import { ProductDetail, ProductsList } from "@/components/admin/ProductsAdmin";
import ChargesSettings from "@/components/admin/ChargesSettings";
import DeliveryAdmin from "@/components/admin/DeliveryAdmin";
import WhatsAppAdmin, { OrderMessages } from "@/components/admin/WhatsAppAdmin";
import { Badge, Button, Card, Empty, PageHeader, Tabs, td, th } from "@/components/admin/ui";

type Order = ServerOrder & { customerName: string; customerId: string };
type Txn = { id: string; orderId: string; customerName: string; type: "payment" | "refund"; amount: number; method: string; at: string; note: string };
type AdminCustomer = Customer & { orderCount: number; spent: number; lastLoginAt?: string; loginCount?: number; logins?: { at: string; device: string }[] };
type Report = {
  days: number; sales: number; orders: number; avgOrder: number; units: number; delivery: number; pickup: number;
  topProducts: { id: string; name: string; qty: number; revenue: number }[];
  byCategory: { category: string; qty: number; revenue: number }[];
  byPayment: { method: string; orders: number; amount: number }[];
  statusCounts: Record<OrderStatus, number>;
  lowStock: { id: string; name: string; stock: number }[];
  outOfStockCount: number;
  lowStockCount: number;
};
type Summary = {
  stats: { totalSales: number; collected: number; orders: number; ordersToday: number; open: number; customers: number; products: number; published: number; returnsOpen: number; refundsDue: number };
  daily: { day: string; orders: number; sales: number }[];
  report: Report;
  orders: Order[];
  transactions: Txn[];
  customers: AdminCustomer[];
};
type Page = "home" | "orders" | "products" | "customers" | "finance" | "reports" | "delivery" | "whatsapp" | "settings";

const STATUS: { id: OrderStatus; label: string; tone: "blue" | "yellow" | "green" | "red" | "gray" }[] = [
  { id: "placed", label: "New", tone: "blue" },
  { id: "confirmed", label: "Confirmed", tone: "blue" },
  { id: "packed", label: "Packed", tone: "yellow" },
  { id: "ready", label: "Out for delivery / Ready", tone: "yellow" },
  { id: "completed", label: "Delivered / Collected", tone: "green" },
  { id: "cancelled", label: "Cancelled", tone: "red" },
];
const PAY_TONE = { pending: "yellow", paid: "green", refunded: "gray" } as const;
const PAY_LABEL = { pending: "Payment pending", paid: "Paid", refunded: "Refunded" } as const;
const when = (iso?: string) => (iso ? new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "—");
const ago = (iso?: string) => {
  if (!iso) return "Never";
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  return m < 1 ? "Just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`;
};
const POLL_MS = 8000;

export default function AdminPage() {
  return <Suspense fallback={<Splash />}><Admin /></Suspense>;
}

function Splash() {
  return <div className="grid min-h-screen place-items-center bg-[#f1f1f1] text-sm text-slate-500">Loading…</div>;
}

function Admin() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const page = (params.get("p") as Page) || "home";
  const id = params.get("id");
  const go = useCallback((p: Page, itemId?: string, tab?: string) => router.push(`${pathname}?p=${p}${itemId ? `&id=${encodeURIComponent(itemId)}` : ""}${tab ? `&t=${tab}` : ""}`), [router, pathname]);

  const [state, setState] = useState<"loading" | "login" | "in">("loading");
  const [data, setData] = useState<Summary | null>(null);
  const [days, setDays] = useState(30);
  const [toast, setToast] = useState<string | null>(null);
  const [alerts, setAlerts] = useState<{ id: string; order: string; text: string }[]>([]);
  const [navOpen, setNavOpen] = useState(false);
  const [q, setQ] = useState("");
  const stamp = useRef<string | null>(null);
  const lastOrder = useRef<string | null | undefined>(undefined);
  const lastReturn = useRef<string | null | undefined>(undefined);
  const lastCancel = useRef<string | null | undefined>(undefined);

  const notify = useCallback((m: string) => { setToast(m); setTimeout(() => setToast(null), 2600); }, []);

  const load = useCallback(async (d = days) => {
    const res = await fetch(`/api/admin/summary?days=${d}`, { cache: "no-store" });
    if (res.status === 401) return setState("login");
    setData(await res.json());
    setState("in");
  }, [days]);

  useEffect(() => { load(); }, [load]);

  // Live updates: check every few seconds; reload when anything changed; alert on new orders.
  useEffect(() => {
    if (state !== "in") return;
    let stop = false;
    const tick = async () => {
      if (document.hidden) return;
      const res = await fetch("/api/admin/live", { cache: "no-store" }).catch(() => null);
      if (!res || stop) return;
      if (res.status === 401) return setState("login");
      const live = await res.json();
      const alert = (id: string, order: string, text: string) => setAlerts((a) => [{ id, order, text }, ...a.filter((x) => x.id !== id)].slice(0, 5));
      if (lastOrder.current !== undefined && live.lastOrderId && live.lastOrderId !== lastOrder.current) {
        const fresh = live.latest.find((o: { id: string }) => o.id === live.lastOrderId);
        if (fresh) alert(fresh.id, fresh.id, `New order #${fresh.id} · ${fresh.customerName} · ${rupees(fresh.total)}`);
      }
      const r = live.lastReturn, c = live.lastCancel;
      if (lastReturn.current !== undefined && r && r.id !== lastReturn.current && r.by === "customer")
        alert(r.id, r.orderId, `${r.kind === "exchange" ? "Exchange" : "Return"} request ${r.id} for #${r.orderId} · ${r.customerName}`);
      if (lastCancel.current !== undefined && c && c.id !== lastCancel.current)
        alert(`cancel-${c.id}`, c.id, `Order #${c.id} was cancelled by ${c.customerName}`);
      lastOrder.current = live.lastOrderId;
      lastReturn.current = r?.id ?? null;
      lastCancel.current = c?.id ?? null;
      if (stamp.current !== null && live.stamp !== stamp.current) load();
      stamp.current = live.stamp;
    };
    tick();
    const t = setInterval(tick, POLL_MS);
    return () => { stop = true; clearInterval(t); };
  }, [state, load]);

  /** Send a change to the server, show a short message, and reload. Returns true when it worked. */
  const busy = useRef(false); // ignore a second click while the first one is still saving
  const call = async (url: string, body: unknown, method: string, done: string) => {
    if (busy.current) return false;
    busy.current = true;
    try { await api(url, body, method); notify(done); await load(); return true; }
    catch (e) { notify((e as Error).message); return false; }
    finally { busy.current = false; }
  };

  const updateOrder = async (orderId: string, body: { status?: OrderStatus; paymentStatus?: PaymentStatus; note?: string }) => {
    const label = STATUS.find((x) => x.id === body.status)?.label;
    await call(`/api/admin/orders/${orderId}`, body, "PATCH",
      body.paymentStatus === "paid" ? "Payment recorded" : body.paymentStatus === "refunded" ? "Refund recorded" : label ? `Saved — customer now sees “${label}”` : "Order updated");
  };

  if (state === "loading") return <Splash />;
  if (state === "login") return <AdminLogin onDone={() => load()} />;
  if (!data) return null;

  const nav: { id: Page; label: string; icon: React.ElementType; badge?: number }[] = [
    { id: "home", label: "Home", icon: Home },
    { id: "orders", label: "Orders", icon: ShoppingBag, badge: data.stats.open },
    { id: "products", label: "Products", icon: Package },
    { id: "customers", label: "Customers", icon: Users },
    { id: "finance", label: "Transactions", icon: Receipt },
    { id: "reports", label: "Reports", icon: BarChart3 },
    { id: "delivery", label: "Delivery", icon: Truck },
    { id: "whatsapp", label: "WhatsApp", icon: MessageCircle },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  const search = (e: React.FormEvent) => {
    e.preventDefault();
    const s = q.trim().toUpperCase().replace(/^#/, "");
    if (!s) return;
    const order = data.orders.find((o) => o.id === s || o.id === "ORT" + s || o.id === "ORT" + s.padStart(3, "0") || o.formerId === s || (o.returns ?? []).some((r) => r.id === s));
    if (order) { go("orders", order.id); setQ(""); return; }
    const cust = data.customers.find((c) => c.phone.includes(q.trim()) || c.name.toLowerCase().includes(q.trim().toLowerCase()));
    if (cust) { go("customers", cust.id); setQ(""); return; }
    notify("No order or customer found");
  };

  return (
    <div className="min-h-screen bg-[#f1f1f1] text-slate-800">
      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 bg-[#1a1a1a] px-3 text-white">
        <button className="rounded-lg p-1.5 hover:bg-white/10 lg:hidden" onClick={() => setNavOpen(!navOpen)} aria-label="Menu"><Menu className="size-5" /></button>
        <span className="flex items-center gap-2 lg:w-52"><span className="grid size-7 place-items-center rounded-lg bg-sun text-ink"><Store className="size-4" /></span><b className="text-sm">Little Factory</b></span>
        <form onSubmit={search} className="relative mx-auto hidden w-full max-w-md sm:block">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-white/50" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search order number, customer name or phone" className="w-full rounded-lg border border-white/10 bg-white/10 py-1.5 pl-9 pr-3 text-sm text-white placeholder:text-white/50 outline-none focus:bg-white/15" />
        </form>
        <span className="ml-auto flex items-center gap-1.5 text-xs text-white/70 sm:ml-0" title="New orders appear automatically">
          <span className="relative flex size-2"><span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" /><span className="relative inline-flex size-2 rounded-full bg-emerald-400" /></span>Live
        </span>
        <a href="/" target="_blank" className="hidden items-center gap-1 rounded-lg px-2 py-1.5 text-sm text-white/80 hover:bg-white/10 md:flex"><ExternalLink className="size-4" />View shop</a>
        <button onClick={async () => { await api("/api/admin/logout", {}); setState("login"); }} className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm text-white/80 hover:bg-white/10"><LogOut className="size-4" /><span className="hidden md:inline">Log out</span></button>
      </header>

      <div className="flex">
        <aside className={`fixed inset-y-14 left-0 z-20 w-56 shrink-0 bg-[#ebebeb] p-2 transition-transform lg:sticky lg:top-14 lg:h-[calc(100vh-3.5rem)] lg:translate-x-0 ${navOpen ? "translate-x-0 shadow-xl" : "-translate-x-full"}`}>
          <nav className="space-y-0.5">
            {nav.map(({ id: p, label, icon: Icon, badge }) => (
              <button key={p} onClick={() => { go(p); setNavOpen(false); }} className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm font-semibold ${page === p ? "bg-white text-slate-900 shadow-sm" : "text-slate-700 hover:bg-white/60"}`}>
                <Icon className="size-4" />{label}
                {!!badge && <span className="ml-auto rounded-full bg-slate-900 px-1.5 text-[11px] text-white">{badge}</span>}
              </button>
            ))}
          </nav>
        </aside>

        <main className="min-w-0 flex-1 px-4 py-5 lg:px-8">
          <div className="mx-auto max-w-[1100px]">
            {page === "home" && <HomePage data={data} go={go} />}
            {page === "orders" && (id ? <OrderDetail order={data.orders.find((o) => o.id === id || o.formerId === id)} customer={data.customers.find((c) => c.id === data.orders.find((o) => o.id === id || o.formerId === id)?.customerId)} update={updateOrder} call={call} notify={notify} back={() => go("orders")} go={go} /> : <OrdersPage key={params.get("t") ?? ""} initialTab={params.get("t")} orders={data.orders} open={(oid) => go("orders", oid)} />)}
            {page === "products" && (id ? <ProductDetail key={id} id={id} notify={notify} back={() => go("products")} open={(pid) => go("products", pid)} /> : <ProductsList notify={notify} open={(pid) => go("products", pid)} />)}
            {page === "customers" && (id ? <CustomerDetail customer={data.customers.find((c) => c.id === id)} orders={data.orders.filter((o) => o.customerId === id)} back={() => go("customers")} go={go} /> : <CustomersPage customers={data.customers} open={(cid) => go("customers", cid)} />)}
            {page === "finance" && <FinancePage txns={data.transactions} go={go} />}
            {page === "reports" && <ReportsPage data={data} days={days} setDays={(d) => { setDays(d); load(d); }} go={go} />}
            {page === "delivery" && <DeliveryAdmin notify={notify} />}
            {page === "whatsapp" && <WhatsAppAdmin notify={notify} go={(oid) => go("orders", oid)} />}
            {page === "settings" && <ChargesSettings notify={notify} />}
          </div>
        </main>
      </div>

      <div className="fixed right-4 top-16 z-50 w-80 space-y-2">
        {alerts.map((a) => (
          <div key={a.id} className="flex items-start gap-3 rounded-xl bg-[#1a1a1a] p-3 text-sm text-white shadow-xl">
            <Bell className="mt-0.5 size-4 shrink-0 text-sun" />
            <button className="flex-1 text-left" onClick={() => { go("orders", a.order); setAlerts((x) => x.filter((y) => y.id !== a.id)); }}>{a.text}<span className="mt-0.5 block text-xs text-white/60">Click to open</span></button>
            <button onClick={() => setAlerts((x) => x.filter((y) => y.id !== a.id))} aria-label="Dismiss"><X className="size-4 text-white/60" /></button>
          </div>
        ))}
      </div>
      {toast && <div className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-[#1a1a1a] px-4 py-2 text-sm font-medium text-white shadow-lg">{toast}</div>}
    </div>
  );
}

// ── Login ────────────────────────────────────────────────────────────────
function AdminLogin({ onDone }: { onDone: () => void }) {
  const [pw, setPw] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [devPw, setDevPw] = useState<string | null>(null);
  useEffect(() => { api<{ password: string | null }>("/api/admin/dev-password").then((d) => setDevPw(d.password)).catch(() => {}); }, []);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try { await api("/api/admin/login", { password: pw }); onDone(); } catch (err) { setError((err as Error).message); }
  };
  return (
    <div className="grid min-h-screen place-items-center bg-[#f1f1f1] p-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-xl border border-black/5 bg-white p-6 shadow-sm">
        <span className="grid size-10 place-items-center rounded-xl bg-sun text-ink"><Store className="size-5" /></span>
        <h1 className="mt-4 text-2xl font-bold text-slate-900">Welcome! 👋</h1>
        <p className="mt-1 text-sm text-slate-500">Log in to Little Factory admin to manage orders, products and stock.</p>
        {devPw && (
          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            <p>Admin password: <b className="select-all font-mono">{devPw}</b></p>
            <button type="button" onClick={() => setPw(devPw)} className="mt-1 text-xs font-semibold underline">Fill it in for me</button>
            <p className="mt-1 text-[11px] text-amber-700">Shown only on this computer while testing. Hidden automatically when the site goes online.</p>
          </div>
        )}
        <label className="mt-5 block text-xs font-medium text-slate-700" htmlFor="apw">Password</label>
        <input id="apw" type="password" autoFocus autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900 focus:ring-1 focus:ring-slate-900" />
        {error && <p className="mt-3 flex gap-2 rounded-lg bg-rose-50 p-2.5 text-sm text-rose-800"><CircleAlert className="size-4 shrink-0" />{error}</p>}
        <button className="mt-4 w-full rounded-lg bg-slate-900 py-2 text-sm font-semibold text-white hover:bg-slate-800">Log in</button>
      </form>
    </div>
  );
}

// ── Home ─────────────────────────────────────────────────────────────────
function Metric({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="px-4 py-3">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-0.5 text-xl font-bold text-slate-900">{value}</p>
      {sub && <p className="text-xs text-slate-500">{sub}</p>}
    </div>
  );
}

type Go = (p: Page, id?: string, tab?: string) => void;

function HomePage({ data, go }: { data: Summary; go: Go }) {
  const { stats, report: r } = data;
  const toFulfil = data.orders.filter((o) => ["placed", "confirmed", "packed", "ready"].includes(o.status));
  const unpaid = data.orders.filter((o) => o.paymentStatus === "pending" && o.status !== "cancelled");

  const h = new Date().getHours();
  const greeting = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";

  return (
    <>
      <PageHeader title={`${greeting}, welcome back 👋`} sub="Here's what's happening with your store." />
      <Card pad={false}>
        <div className="grid grid-cols-2 divide-x divide-y divide-slate-100 md:grid-cols-4 md:divide-y-0">
          <Metric label="Total sales" value={rupees(stats.totalSales)} sub={`${rupees(stats.collected)} collected`} />
          <Metric label="Orders" value={String(stats.orders)} sub={`${stats.ordersToday} today`} />
          <Metric label="Customers" value={String(stats.customers)} />
          <Metric label="Active products" value={`${stats.published} / ${stats.products}`} />
        </div>
      </Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_320px]">
        <Card title={`Sales over the last ${data.report.days} days`} action={<button onClick={() => go("reports")} className="text-xs font-semibold text-slate-600 hover:underline">View report</button>}>
          <DailySales data={data.daily} />
        </Card>
        <Card title="To do">
          <ul className="space-y-2 text-sm">
            <Todo n={toFulfil.length} text="orders to prepare" onClick={() => go("orders")} />
            <Todo n={unpaid.length} text="orders waiting for payment" onClick={() => go("orders", undefined, "unpaid")} />
            <Todo n={stats.returnsOpen} text="return / exchange requests" onClick={() => go("orders", undefined, "returns")} warn />
            {stats.refundsDue > 0 && <Todo n={stats.refundsDue} text="cancelled orders paid — refund due" onClick={() => go("orders", undefined, "cancelled")} warn />}
            <Todo n={r.outOfStockCount} text="active products out of stock" onClick={() => go("products")} warn />
            <Todo n={r.lowStockCount} text="products low on stock (1–5 left)" onClick={() => go("products")} />
          </ul>
        </Card>
      </div>

      <Card className="mt-4" pad={false} title="Recent orders" action={<button onClick={() => go("orders")} className="text-xs font-semibold text-slate-600 hover:underline">View all</button>}>
        {data.orders.length ? <OrdersTable orders={data.orders.slice(0, 6)} open={(oid) => go("orders", oid)} /> : <Empty title="No orders yet" text="New orders appear here automatically, as soon as a customer places one." />}
      </Card>
    </>
  );
}

function Todo({ n, text, onClick, warn }: { n: number; text: string; onClick: () => void; warn?: boolean }) {
  return (
    <li>
      <button onClick={onClick} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-slate-50">
        {warn && n > 0 ? <AlertTriangle className="size-4 text-amber-500" /> : <span className={`size-2 rounded-full ${n ? "bg-slate-900" : "bg-slate-300"}`} />}
        <b>{n}</b> <span className="text-slate-600">{text}</span>
      </button>
    </li>
  );
}

// ── Orders ───────────────────────────────────────────────────────────────
function StatusBadge({ s }: { s: OrderStatus }) {
  const x = STATUS.find((y) => y.id === s)!;
  return <Badge tone={x.tone} dot>{x.label}</Badge>;
}

function OrdersTable({ orders, open }: { orders: Order[]; open: (id: string) => void }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead className="border-b border-slate-100 bg-slate-50/60">
          <tr><th className={th}>Order</th><th className={th}>Date</th><th className={th}>Customer</th><th className={`${th} text-right`}>Total</th><th className={th}>Payment</th><th className={th}>Status</th><th className={th}>Items</th><th className={th}>Delivery</th></tr>
        </thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.id} onClick={() => open(o.id)} className="cursor-pointer border-b border-slate-100 last:border-0 hover:bg-slate-50">
              <td className={`${td} font-semibold text-slate-900`}>#{o.id}</td>
              <td className={`${td} whitespace-nowrap text-slate-600`}>{when(o.createdAt)}</td>
              <td className={td}>{o.customerName}</td>
              <td className={`${td} text-right`}>{rupees(o.total)}</td>
              <td className={td}><Badge tone={PAY_TONE[o.paymentStatus]} dot>{PAY_LABEL[o.paymentStatus]}</Badge></td>
              <td className={td}><span className="flex flex-wrap gap-1"><StatusBadge s={o.status} />{openReturns(o).map((r) => <Badge key={r.id} tone="red">{r.kind === "exchange" ? "Exchange" : "Return"} {r.status}</Badge>)}</span></td>
              <td className={`${td} text-slate-600`}>{o.items.reduce((s, i) => s + i.qty, 0)}</td>
              <td className={`${td} text-slate-600`}>{o.mode === "pickup" ? "Store pickup" : o.speed === "express" ? <span className="flex items-center gap-1 font-semibold text-orange-700"><Zap className="size-3.5" />Express</span> : "Home delivery"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type OrdersTab = "all" | "open" | "unpaid" | "completed" | "returns" | "cancelled";
function OrdersPage({ orders, open, initialTab }: { orders: Order[]; open: (id: string) => void; initialTab?: string | null }) {
  const [tab, setTab] = useState<OrdersTab>((["open", "unpaid", "completed", "returns", "cancelled"].includes(initialTab ?? "") ? initialTab : "all") as OrdersTab);
  const [q, setQ] = useState("");
  const shown = orders.filter((o) => {
    if (tab === "open" && ["completed", "cancelled"].includes(o.status)) return false;
    if (tab === "unpaid" && (o.paymentStatus !== "pending" || o.status === "cancelled")) return false;
    if (tab === "completed" && o.status !== "completed") return false;
    if (tab === "cancelled" && o.status !== "cancelled") return false;
    if (tab === "returns" && !(o.returns ?? []).length) return false;
    const s = q.trim().toLowerCase();
    return !s || `${o.id} ${o.formerId ?? ""} ${o.customerName} ${o.address.phone} ${(o.returns ?? []).map((r) => r.id).join(" ")}`.toLowerCase().includes(s);
  });
  return (
    <>
      <PageHeader title="Orders" sub="New orders appear here automatically." />
      <Card pad={false}>
        <div className="border-b border-slate-100 pb-2">
          <Tabs value={tab} onChange={setTab} tabs={[
            { id: "all", label: "All" }, { id: "open", label: "Open", count: orders.filter((o) => !["completed", "cancelled"].includes(o.status)).length },
            { id: "unpaid", label: "Unpaid" }, { id: "completed", label: "Delivered" },
            { id: "returns", label: "Returns & exchanges", count: orders.reduce((n, o) => n + openReturns(o).length, 0) }, { id: "cancelled", label: "Cancelled" },
          ]} />
        </div>
        <div className="border-b border-slate-100 p-2">
          <div className="relative"><Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <input className="w-full rounded-lg border border-slate-300 py-1.5 pl-8 pr-3 text-sm outline-none focus:border-slate-900" placeholder="Search by order number, customer or phone" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        </div>
        {shown.length ? <OrdersTable orders={shown} open={open} /> : <Empty title="No orders here" text="Orders appear as soon as customers place them." />}
      </Card>
    </>
  );
}

type Call = (url: string, body: unknown, method: string, done: string) => Promise<boolean>;

function OrderDetail({ order: o, customer, update, call, notify, back, go }: { order?: Order; customer?: AdminCustomer; update: (id: string, b: { status?: OrderStatus; paymentStatus?: PaymentStatus; note?: string }) => void; call: Call; notify: (m: string) => void; back: () => void; go: Go }) {
  if (!o) return <><PageHeader title="Order not found" back={back} /><Card><Empty title="This order doesn't exist" /></Card></>;
  const next: Partial<Record<OrderStatus, { to: OrderStatus; label: string }>> = {
    placed: { to: "confirmed", label: "Confirm order" }, confirmed: { to: "packed", label: "Mark as packed" },
    packed: { to: "ready", label: o.mode === "delivery" ? "Out for delivery" : "Ready for pickup" }, ready: { to: "completed", label: o.mode === "delivery" ? "Mark delivered" : "Mark collected" },
  };
  const step = next[o.status];
  return (
    <>
      <PageHeader
        title={<span className="flex flex-wrap items-center gap-2">#{o.id} <Badge tone={PAY_TONE[o.paymentStatus]} dot>{PAY_LABEL[o.paymentStatus]}</Badge> <StatusBadge s={o.status} /></span>}
        sub={`${when(o.createdAt)} · ${o.mode === "pickup" ? "Store pickup" : o.speed === "express" ? "⚡ Express delivery" : "Home delivery"}${o.zoneName ? ` · ${o.zoneName}` : ""}`}
        back={back}
        actions={<>
          <Button href={`/invoice/${o.id}`}><FileText className="size-4" />Invoice</Button>
          {(o.status === "placed" || o.status === "confirmed" || o.status === "packed" || o.status === "ready") && (
            <Button onClick={() => { const note = prompt(`Cancel order #${o.id}? The items go back into stock.\n\nReason (shown to the customer):`, ""); if (note !== null) update(o.id, { status: "cancelled", note: note.trim() }); }}>Cancel order</Button>
          )}
          {step && <Button primary onClick={() => update(o.id, { status: step.to })}>{step.label}</Button>}
        </>}
      />
      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          {o.status === "cancelled" && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">
              <b>Cancelled by {o.cancelledBy === "customer" ? "the customer" : "you"}</b>{o.cancelReason && <> · {o.cancelReason}</>}
              {o.paymentStatus === "paid" && <span className="mt-1 block font-semibold">This order was paid. Refund the customer from the payment card below.</span>}
            </div>
          )}
          <Card title={<span className="flex items-center gap-2"><StatusBadge s={o.status} />{o.items.reduce((s, i) => s + i.qty, 0)} items</span>} pad={false}>
            <ul className="divide-y divide-slate-100">
              {o.items.map((it) => (
                <li key={it.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                  <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50 text-xl">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {it.image ? <img src={it.image} alt="" className="size-full object-cover" /> : it.emoji}
                  </span>
                  <span className="flex-1"><button onClick={() => go("products", it.id)} className="font-semibold text-slate-900 hover:underline">{it.name}</button><span className="block text-xs text-slate-500">{it.id}</span></span>
                  <span className="text-slate-600">{rupees(it.price)} × {it.qty}</span>
                  <b className="w-20 text-right">{rupees(it.price * it.qty)}</b>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 p-3">
              <span className="mr-auto text-xs text-slate-500">Change status</span>
              <select className="rounded-lg border border-slate-300 px-2 py-1 text-sm" value={o.status} onChange={(e) => update(o.id, { status: e.target.value as OrderStatus })} aria-label="Order status">
                {STATUS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            </div>
          </Card>

          <Card title={<Badge tone={PAY_TONE[o.paymentStatus]} dot>{PAY_LABEL[o.paymentStatus]}</Badge>}>
            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between"><dt className="text-slate-500">Subtotal</dt><dd>{rupees(o.subtotal)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">{o.mode === "pickup" ? "Pickup" : o.speed === "express" ? "Express delivery" : "Delivery"}</dt><dd>{o.deliveryFee ? rupees(o.deliveryFee) : "FREE"}</dd></div>
              {!!o.surcharge && <div className="flex justify-between"><dt className="text-slate-500">{o.surchargeLabel}</dt><dd>{rupees(o.surcharge)}</dd></div>}
              <div className="flex justify-between border-t border-slate-100 pt-1.5 font-bold"><dt>Total</dt><dd>{rupees(o.total)}</dd></div>
              <div className="flex justify-between text-slate-500"><dt>Method</dt><dd>{o.payment}</dd></div>
            </dl>
            <div className="mt-3 flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3">
              {o.paymentStatus === "pending" && o.status !== "cancelled" && <Button primary onClick={() => update(o.id, { paymentStatus: "paid" })}><IndianRupee className="size-4" />Mark as paid</Button>}
              {o.paymentStatus === "paid" && <Button onClick={() => { const left = o.total - (o.returns ?? []).reduce((s, r) => s + (r.refundAmount ?? 0), 0); if (confirm(`Record a refund of ${rupees(left)} for #${o.id}?`)) update(o.id, { paymentStatus: "refunded" }); }}>Refund</Button>}
            </div>
          </Card>

          <ReturnsCard o={o} call={call} />

          <OrderMessages orderId={o.id} notify={notify} />

          <Card title="Timeline">
            <ol className="space-y-2 border-l-2 border-slate-200 pl-4 text-sm">
              {[...o.history].reverse().map((h, i) => (
                <li key={i} className="relative"><span className="absolute -left-[21px] top-1.5 size-2.5 rounded-full border-2 border-white bg-slate-400" />
                  <b>{STATUS.find((s) => s.id === h.status)?.label ?? PAY_LABEL[h.status as PaymentStatus] ?? h.status}</b>
                  <span className="text-slate-500"> by {h.by === "admin" ? "you" : "customer"} · {when(h.at)}</span>{h.note && <span className="block text-slate-600">{h.note}</span>}</li>
              ))}
            </ol>
          </Card>
        </div>

        <div className="space-y-4">
          <Card title="Customer">
            {customer ? (
              <>
                <button onClick={() => go("customers", customer.id)} className="font-semibold text-slate-900 hover:underline">{customer.name}</button>
                <p className="text-sm text-slate-500">{customer.orderCount} order{customer.orderCount === 1 ? "" : "s"} · {rupees(customer.spent)} spent</p>
              </>
            ) : <p className="text-sm">{o.customerName}</p>}
            <h4 className="mt-4 text-xs font-semibold text-slate-500">Contact</h4>
            <p className="text-sm">{o.address.phone}{customer?.email && <><br />{customer.email}</>}</p>
            <a href={`https://wa.me/91${o.address.phone}`} target="_blank" rel="noreferrer" className="text-xs font-semibold text-emerald-700 hover:underline">WhatsApp customer</a>
            <h4 className="mt-4 text-xs font-semibold text-slate-500">{o.mode === "delivery" ? "Delivery address" : "Store pickup"}</h4>
            <p className="text-sm">{o.mode === "delivery" ? <>{o.address.name}<br />{o.address.line}{o.address.landmark && `, near ${o.address.landmark}`}<br />{o.address.pincode}</> : o.storeName}</p>
            {o.distanceKm !== undefined && <p className="text-xs text-slate-500">{o.distanceKm} km from store{o.zoneName && ` · ${o.zoneName}`}</p>}
            {o.mapLink && <a href={o.mapLink} target="_blank" rel="noreferrer" className="text-xs font-semibold text-slate-700 hover:underline">Open in Google Maps</a>}
            <h4 className="mt-4 text-xs font-semibold text-slate-500">{o.mode === "delivery" ? "Delivery slot" : "Pickup time"}</h4>
            <p className="text-sm">{o.slot || "—"}</p>
          </Card>
        </div>
      </div>
    </>
  );
}

// ── Returns & exchanges ──────────────────────────────────────────────────
const RETURN_TONE = { requested: "yellow", approved: "blue", completed: "green", rejected: "gray" } as const;

function ReturnsCard({ o, call }: { o: Order; call: Call }) {
  const [creating, setCreating] = useState(false);
  const list = o.returns ?? [];
  const canCreate = o.status === "completed" && returnable(o).length > 0;
  if (!list.length && o.status !== "completed") return null;
  return (
    <Card title={<span className="flex items-center gap-2"><RotateCcw className="size-4" />Returns & exchanges</span>}
      action={canCreate && !creating ? <Button small onClick={() => setCreating(true)}>Create return / exchange</Button> : undefined}>
      {!list.length && !creating && <p className="text-sm text-slate-500">No returns or exchanges. Customers can ask for one from their account for 7 days after delivery.</p>}
      <div className="space-y-3">
        {[...list].reverse().map((r) => <ReturnRow key={r.id} o={o} r={r} call={call} />)}
        {creating && <NewReturn o={o} call={call} close={() => setCreating(false)} />}
      </div>
    </Card>
  );
}

function ReturnRow({ o, r, call }: { o: Order; r: ReturnRequest; call: Call }) {
  const [restock, setRestock] = useState(r.kind === "return" && !["Damaged or broken", "Missing parts"].includes(r.reason));
  const value = r.items.reduce((s, it) => s + it.price * it.qty, 0);
  const url = `/api/admin/orders/${o.id}/returns/${r.id}`;
  const act = (action: string, done: string, note = "") => call(url, { action, restock, note }, "PATCH", done);
  const open = r.status === "requested" || r.status === "approved";
  return (
    <div className="rounded-lg border border-slate-200 p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <b>{r.id}</b><Badge tone={r.kind === "exchange" ? "blue" : "gray"}>{KIND_LABEL[r.kind]}</Badge><Badge tone={RETURN_TONE[r.status]} dot>{RETURN_STATUS_LABEL[r.status]}</Badge>
        <span className="ml-auto text-xs text-slate-500">by {r.by === "admin" ? "you" : "customer"} · {when(r.createdAt)}</span>
      </div>
      <ul className="mt-2 space-y-0.5">{r.items.map((it) => <li key={it.id} className="flex justify-between"><span>{it.name} × {it.qty}</span><span className="text-slate-600">{rupees(it.price * it.qty)}</span></li>)}</ul>
      <p className="mt-2 text-slate-600"><span className="text-slate-500">Reason:</span> {r.reason}{r.note && <> · “{r.note}”</>}</p>
      {r.adminNote && <p className="text-slate-600"><span className="text-slate-500">Your note:</span> {r.adminNote}</p>}
      {r.status === "completed" && (
        <p className="mt-1 font-medium text-emerald-700">
          {r.kind === "exchange" ? "Replacement sent." : r.refundAmount ? `Refunded ${rupees(r.refundAmount)}.` : "Completed — no payment was recorded, so nothing was refunded."}
          {r.restocked && " Returned items put back in stock."}
        </p>
      )}
      {open && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
          <label className="mr-auto flex items-center gap-2 text-xs text-slate-600"><input type="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} />Put returned items back in stock (only if they can be sold again)</label>
          <Button small onClick={() => { const n = prompt(`Reject ${r.id}? Reason (shown to the customer):`, ""); if (n !== null) act("reject", "Request rejected", n.trim()); }}>Reject</Button>
          {r.status === "requested" && <Button small onClick={() => act("approve", "Request approved — arrange the pickup")}>Approve</Button>}
          <Button small primary onClick={() => {
            const msg = r.kind === "exchange"
              ? `Item received back and replacement sent for ${r.id}? The replacement is taken out of stock.`
              : o.paymentStatus === "paid" ? `Item received back? Record a refund of ${rupees(value)} for ${r.id}.` : `Item received back? This order has no payment recorded, so no refund will be recorded.`;
            if (confirm(msg)) act("complete", r.kind === "exchange" ? "Exchange completed" : "Return completed");
          }}>{r.kind === "exchange" ? "Mark replacement sent" : `Complete & refund ${rupees(value)}`}</Button>
        </div>
      )}
    </div>
  );
}

function NewReturn({ o, call, close }: { o: Order; call: Call; close: () => void }) {
  const left = returnable(o);
  const [kind, setKind] = useState<ReturnKind>("return");
  const [qty, setQty] = useState<Record<string, number>>({});
  const [reason, setReason] = useState(RETURN_REASONS[0]);
  const [note, setNote] = useState("");
  const items = left.filter((it) => (qty[it.id] ?? 0) > 0).map((it) => ({ id: it.id, qty: qty[it.id] }));
  const submit = async () => {
    if (await call(`/api/admin/orders/${o.id}/returns`, { kind, items, reason, note }, "POST", `${kind === "exchange" ? "Exchange" : "Return"} created`)) close();
  };
  return (
    <div className="rounded-lg border border-slate-300 bg-slate-50 p-3 text-sm">
      <div className="flex gap-4">
        {(["return", "exchange"] as const).map((k) => <label key={k} className="flex items-center gap-1.5"><input type="radio" checked={kind === k} onChange={() => setKind(k)} />{KIND_LABEL[k]}</label>)}
      </div>
      <ul className="mt-3 space-y-1.5">
        {left.map((it) => (
          <li key={it.id} className="flex items-center gap-2">
            <span className="flex-1">{it.name} <span className="text-slate-500">({rupees(it.price)})</span></span>
            <select aria-label={`Quantity of ${it.name}`} className="rounded-lg border border-slate-300 bg-white px-2 py-1" value={qty[it.id] ?? 0} onChange={(e) => setQty({ ...qty, [it.id]: Number(e.target.value) })}>
              {Array.from({ length: it.qty + 1 }, (_, n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </li>
        ))}
      </ul>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <select aria-label="Reason" className="rounded-lg border border-slate-300 bg-white px-2 py-1.5" value={reason} onChange={(e) => setReason(e.target.value)}>{RETURN_REASONS.map((x) => <option key={x}>{x}</option>)}</select>
        <input className="rounded-lg border border-slate-300 bg-white px-2 py-1.5" placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />
      </div>
      <div className="mt-3 flex justify-end gap-2"><Button small onClick={close}>Cancel</Button><Button small primary disabled={!items.length} onClick={submit}>Create request</Button></div>
    </div>
  );
}

// ── Customers ────────────────────────────────────────────────────────────
function CustomersPage({ customers, open }: { customers: AdminCustomer[]; open: (id: string) => void }) {
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"recent" | "login" | "spent">("recent");
  const shown = customers
    .filter((c) => `${c.name} ${c.phone} ${c.email}`.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => (sort === "spent" ? b.spent - a.spent : sort === "login" ? (b.lastLoginAt ?? "").localeCompare(a.lastLoginAt ?? "") : b.createdAt.localeCompare(a.createdAt)));
  const today = new Date().toISOString().slice(0, 10);
  const activeToday = customers.filter((c) => c.lastLoginAt?.startsWith(today)).length;
  return (
    <>
      <PageHeader title="Customers" sub={`${customers.length} customers · ${activeToday} logged in today`} />
      <Card pad={false}>
        <div className="flex flex-wrap gap-2 border-b border-slate-100 p-2">
          <div className="relative min-w-56 flex-1"><Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <input className="w-full rounded-lg border border-slate-300 py-1.5 pl-8 pr-3 text-sm outline-none focus:border-slate-900" placeholder="Search name, phone or email" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <select className="rounded-lg border border-slate-300 px-2 py-1.5 text-sm" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sort">
            <option value="recent">Newest first</option><option value="login">Last login</option><option value="spent">Top spenders</option>
          </select>
        </div>
        {shown.length ? (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-slate-100 bg-slate-50/60"><tr><th className={th}>Customer</th><th className={th}>Phone</th><th className={th}>Last login</th><th className={th}>Logins</th><th className={`${th} text-right`}>Orders</th><th className={`${th} text-right`}>Amount spent</th><th className={th}>Joined</th></tr></thead>
              <tbody>{shown.map((c) => (
                <tr key={c.id} onClick={() => open(c.id)} className="cursor-pointer border-b border-slate-100 last:border-0 hover:bg-slate-50">
                  <td className={td}><b className="text-slate-900">{c.name}</b><span className="block text-xs text-slate-500">{c.email || "No email"}</span></td>
                  <td className={td}>{c.phone}</td>
                  <td className={td} title={when(c.lastLoginAt)}>{ago(c.lastLoginAt)}{c.logins?.[0] && <span className="block text-xs text-slate-500">{c.logins[0].device}</span>}</td>
                  <td className={td}>{c.loginCount ?? 0}</td>
                  <td className={`${td} text-right`}>{c.orderCount}</td>
                  <td className={`${td} text-right`}>{rupees(c.spent)}</td>
                  <td className={`${td} whitespace-nowrap text-slate-600`}>{new Date(c.createdAt).toLocaleDateString("en-IN", { dateStyle: "medium" })}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <Empty title="No customers yet" text="Customers appear here as soon as they create an account." />}
      </Card>
    </>
  );
}

function CustomerDetail({ customer: c, orders, back, go }: { customer?: AdminCustomer; orders: Order[]; back: () => void; go: Go }) {
  if (!c) return <><PageHeader title="Customer not found" back={back} /><Card><Empty title="This customer doesn't exist" /></Card></>;
  return (
    <>
      <PageHeader title={c.name} back={back} sub={`Customer since ${new Date(c.createdAt).toLocaleDateString("en-IN", { dateStyle: "medium" })}`} />
      <Card pad={false}>
        <div className="grid grid-cols-2 divide-x divide-slate-100 md:grid-cols-4">
          <Metric label="Amount spent" value={rupees(c.spent)} />
          <Metric label="Orders" value={String(c.orderCount)} />
          <Metric label="Logins" value={String(c.loginCount ?? 0)} />
          <Metric label="Last login" value={ago(c.lastLoginAt)} sub={when(c.lastLoginAt)} />
        </div>
      </Card>
      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <Card title="Orders" pad={false}>{orders.length ? <OrdersTable orders={orders} open={(oid) => go("orders", oid)} /> : <Empty title="No orders yet" />}</Card>
          <Card title="Login activity" pad={false}>
            {c.logins?.length ? (
              <table className="w-full"><thead className="border-b border-slate-100 bg-slate-50/60"><tr><th className={th}>When</th><th className={th}>Device</th></tr></thead>
                <tbody>{c.logins.map((l, i) => <tr key={i} className="border-b border-slate-100 last:border-0"><td className={td}>{when(l.at)} <span className="text-xs text-slate-500">({ago(l.at)})</span></td><td className={td}>{l.device}</td></tr>)}</tbody></table>
            ) : <Empty title="No logins recorded yet" />}
          </Card>
        </div>
        <Card title="Customer details">
          <h4 className="text-xs font-semibold text-slate-500">Contact</h4>
          <p className="text-sm">{c.phone}<br />{c.email || "No email"}</p>
          <a href={`https://wa.me/91${c.phone}`} target="_blank" rel="noreferrer" className="text-xs font-semibold text-emerald-700 hover:underline">WhatsApp customer</a>
          <h4 className="mt-4 text-xs font-semibold text-slate-500">Saved address</h4>
          <p className="text-sm">{c.address?.line ? <>{c.address.name}<br />{c.address.line}{c.address.landmark && `, near ${c.address.landmark}`}<br />{c.address.pincode}</> : "No address saved"}</p>
          <h4 className="mt-4 text-xs font-semibold text-slate-500">Customer ID</h4>
          <p className="text-sm">{c.id}</p>
          <p className="mt-4 text-xs text-slate-400">Passwords are stored encrypted and are never shown.</p>
        </Card>
      </div>
    </>
  );
}

// ── Transactions ─────────────────────────────────────────────────────────
function FinancePage({ txns, go }: { txns: Txn[]; go: Go }) {
  const inflow = txns.filter((t) => t.type === "payment").reduce((s, t) => s + t.amount, 0);
  const refunds = txns.filter((t) => t.type === "refund").reduce((s, t) => s + t.amount, 0);
  return (
    <>
      <PageHeader title="Transactions" sub="Recorded when you mark an order as paid or refunded." />
      <Card pad={false}>
        <div className="grid grid-cols-3 divide-x divide-slate-100">
          <Metric label="Payments received" value={rupees(inflow)} /><Metric label="Refunds" value={rupees(refunds)} /><Metric label="Net collected" value={rupees(inflow - refunds)} />
        </div>
      </Card>
      <Card className="mt-4" pad={false}>
        {txns.length ? (
          <div className="overflow-x-auto"><table className="w-full">
            <thead className="border-b border-slate-100 bg-slate-50/60"><tr><th className={th}>Date</th><th className={th}>Type</th><th className={th}>Order</th><th className={th}>Customer</th><th className={th}>Method</th><th className={`${th} text-right`}>Amount</th></tr></thead>
            <tbody>{txns.map((t) => (
              <tr key={t.id} onClick={() => go("orders", t.orderId)} className="cursor-pointer border-b border-slate-100 last:border-0 hover:bg-slate-50">
                <td className={`${td} whitespace-nowrap`}>{when(t.at)}</td>
                <td className={td}>{t.type === "payment" ? <Badge tone="green">Payment</Badge> : <Badge>Refund</Badge>}</td>
                <td className={`${td} font-semibold`}>#{t.orderId}</td><td className={td}>{t.customerName}</td><td className={td}>{t.method}</td>
                <td className={`${td} text-right font-semibold ${t.type === "refund" ? "text-rose-700" : ""}`}>{t.type === "refund" ? "−" : ""}{rupees(t.amount)}</td>
              </tr>
            ))}</tbody>
          </table></div>
        ) : <Empty title="No transactions yet" text="Open an order and click Mark as paid when the customer pays." />}
      </Card>
    </>
  );
}

// ── Reports ──────────────────────────────────────────────────────────────
function ReportsPage({ data, days, setDays, go }: { data: Summary; days: number; setDays: (d: number) => void; go: Go }) {
  const r = data.report;
  return (
    <>
      <PageHeader title="Reports" actions={
        <div className="flex rounded-lg border border-slate-300 bg-white p-0.5">
          {[7, 30, 90].map((d) => <button key={d} onClick={() => setDays(d)} className={`rounded-md px-3 py-1 text-sm font-semibold ${days === d ? "bg-slate-900 text-white" : "text-slate-600"}`}>{d} days</button>)}
        </div>} />
      <Card pad={false}>
        <div className="grid grid-cols-2 divide-x divide-y divide-slate-100 md:grid-cols-4 md:divide-y-0">
          <Metric label={`Sales (${r.days} days)`} value={rupees(r.sales)} sub="Cancelled orders excluded" />
          <Metric label="Orders" value={String(r.orders)} sub={`${r.delivery} delivery · ${r.pickup} pickup`} />
          <Metric label="Average order value" value={rupees(r.avgOrder)} />
          <Metric label="Units sold" value={String(r.units)} />
        </div>
      </Card>
      <Card className="mt-4" title="Sales per day"><DailySales data={data.daily} /></Card>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title="Top products" pad={false}>
          {r.topProducts.length ? (
            <table className="w-full"><thead className="border-b border-slate-100 bg-slate-50/60"><tr><th className={th}>Product</th><th className={`${th} text-right`}>Units</th><th className={`${th} text-right`}>Sales</th></tr></thead>
              <tbody>{r.topProducts.map((p) => <tr key={p.id} onClick={() => go("products", p.id)} className="cursor-pointer border-b border-slate-100 last:border-0 hover:bg-slate-50"><td className={td}>{p.name}</td><td className={`${td} text-right`}>{p.qty}</td><td className={`${td} text-right font-semibold`}>{rupees(p.revenue)}</td></tr>)}</tbody></table>
          ) : <Empty title="No sales in this period yet" />}
        </Card>
        <Card title="Sales by category"><RankBars rows={r.byCategory.map((c) => ({ label: c.category, value: c.revenue, sub: `${c.qty} units` }))} /></Card>
        <Card title="Payment methods"><RankBars rows={r.byPayment.map((p) => ({ label: p.method, value: p.amount, sub: `${p.orders} orders` }))} /></Card>
        <Card title="Orders by status (all time)">
          <ul className="space-y-1.5 text-sm">{STATUS.map((s) => <li key={s.id} className="flex items-center justify-between"><Badge tone={s.tone} dot>{s.label}</Badge><b>{r.statusCounts[s.id]}</b></li>)}</ul>
        </Card>
      </div>
      <Card className="mt-4" title="Low stock (5 or fewer)" pad={false}>
        {r.lowStock.length ? (
          <table className="w-full"><tbody>{r.lowStock.map((p) => (
            <tr key={p.id} onClick={() => go("products", p.id)} className="cursor-pointer border-b border-slate-100 last:border-0 hover:bg-slate-50"><td className={td}>{p.name} <span className="text-xs text-slate-500">{p.id}</span></td><td className={`${td} text-right`}>{p.stock === 0 ? <Badge tone="red">Out of stock</Badge> : <Badge tone="yellow">{p.stock} left</Badge>}</td></tr>
          ))}</tbody></table>
        ) : <Empty title="Stock looks good" text="All active products have more than 5 in stock." />}
      </Card>
    </>
  );
}
