// Small JSON-file database for customers, orders and payment transactions.
// Good for one shop with a modest number of orders. Move to a real database
// (e.g. Postgres) before you expect many orders at the same moment.
import { promises as fs } from "node:fs";
import path from "node:path";
import seedProducts from "@/data/products.json";
import type { Product } from "@/lib/catalog";
import { DEFAULT_CHARGES, type Charges } from "@/lib/pricing";
import { formatNo, ORDER_PREFIX, type ReturnRequest } from "@/lib/returns";
import { DEFAULT_DELIVERY, type DeliverySettings } from "@/lib/delivery";
import { DEFAULT_WHATSAPP, type WaMessage, type WhatsAppSettings } from "@/lib/whatsapp";

export const DATA_DIR = process.env.LF_DATA_DIR || path.join(process.cwd(), ".data");
const FILE = path.join(DATA_DIR, "db.json");

export type OrderStatus = "placed" | "confirmed" | "packed" | "ready" | "completed" | "cancelled";
export type PaymentStatus = "pending" | "paid" | "refunded";

export type Address = { name: string; phone: string; line: string; landmark: string; pincode: string; lat?: number; lng?: number };

export type Customer = {
  id: string;
  name: string;
  phone: string; // 10 digits, used to log in
  email: string;
  passwordHash: string;
  address: Address | null;
  createdAt: string;
  lastLoginAt?: string;
  loginCount?: number;
  logins?: { at: string; device: string }[]; // most recent first, last 20
};

export type OrderItem = { id: string; name: string; qty: number; price: number; emoji: string; image?: string };

export type DbOrder = {
  id: string; // ORT001, ORT002 …
  formerId?: string; // the old-style number, for orders placed before ORT numbers
  customerId: string;
  createdAt: string;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  surcharge?: number; // surge charge added to this order
  surchargeLabel?: string;
  total: number;
  mode: "delivery" | "pickup";
  speed?: "standard" | "express"; // home delivery speed
  zoneName?: string; // delivery zone the address is in
  lat?: number; // delivery spot picked on the map
  lng?: number;
  slot: string;
  payment: string; // method chosen by the customer
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  address: Address;
  storeName: string;
  distanceKm?: number;
  mapLink?: string;
  history: { at: string; status: OrderStatus | PaymentStatus | string; by: "customer" | "admin"; note?: string }[];
  cancelReason?: string;
  cancelledBy?: "customer" | "admin";
  returns?: ReturnRequest[];
};

export type Transaction = {
  id: string;
  orderId: string;
  customerId: string;
  type: "payment" | "refund";
  amount: number;
  method: string;
  at: string;
  note: string;
};

export type Db = { customers: Customer[]; orders: DbOrder[]; transactions: Transaction[]; products: Product[]; charges: Charges; delivery: DeliverySettings; whatsapp: WhatsAppSettings; messages: WaMessage[]; orderSeq?: number; returnSeq?: number };

const EMPTY = { customers: [], orders: [], transactions: [], messages: [] };

// First run: start the master catalogue from data/products.json, all published.
const seed = () => (seedProducts as Product[]).map((p) => ({ ...p, published: true, stock: p.inStock ? 10 : 0 }));

// Where data lives: a Postgres database when DATABASE_URL is set (on Vercel), otherwise the .data folder.
const PG_URL = process.env.DATABASE_URL || process.env.POSTGRES_URL || "";

/** Fill in defaults for anything missing, then convert old order numbers. */
function complete(db: Partial<Db>): { db: Db; changed: boolean } {
  const full = { ...structuredClone(EMPTY), ...db, products: db.products ?? seed(), charges: { ...DEFAULT_CHARGES, ...db.charges, surge: { ...DEFAULT_CHARGES.surge, ...db.charges?.surge } }, delivery: { ...structuredClone(DEFAULT_DELIVERY), ...db.delivery, hours: { ...DEFAULT_DELIVERY.hours, ...db.delivery?.hours } }, whatsapp: { ...DEFAULT_WHATSAPP, ...db.whatsapp, templates: { ...DEFAULT_WHATSAPP.templates, ...db.whatsapp?.templates } } } as Db;
  return { db: full, changed: renumberOldOrders(full) };
}

async function loadFile(): Promise<Db> {
  let db: Partial<Db> = {};
  try {
    db = JSON.parse(await fs.readFile(FILE, "utf8"));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
  }
  const { db: full, changed } = complete(db);
  if (changed) await save(full);
  return full;
}

// ── Postgres: the whole shop is one JSON document in one row, locked while it changes ──
type Pool = import("pg").Pool;
let pool: Promise<Pool> | null = null;
function pg(): Promise<Pool> {
  pool ??= (async () => {
    const { Pool } = await import("pg");
    const p = new Pool({ connectionString: PG_URL, max: 3, idleTimeoutMillis: 10_000 });
    await p.query("create table if not exists lf_store (id int primary key, data jsonb not null, updated_at timestamptz not null default now())");
    await p.query("insert into lf_store (id, data) values (1, '{}'::jsonb) on conflict (id) do nothing");
    return p;
  })().catch((e) => { pool = null; throw e; });
  return pool;
}

async function loadPg(): Promise<Db> {
  const { rows } = await (await pg()).query("select data from lf_store where id = 1");
  return complete(rows[0]?.data ?? {}).db;
}

async function updatePg<T>(fn: (db: Db) => T | Promise<T>): Promise<T> {
  const client = await (await pg()).connect();
  try {
    await client.query("begin");
    const { rows } = await client.query("select data from lf_store where id = 1 for update"); // other servers wait here
    const { db } = complete(rows[0]?.data ?? {});
    const result = await fn(db);
    await client.query("update lf_store set data = $1, updated_at = now() where id = 1", [JSON.stringify(db)]);
    await client.query("commit");
    return result;
  } catch (e) {
    await client.query("rollback").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

const load = () => (PG_URL ? loadPg() : loadFile());

const ORDER_NO = new RegExp(`^${ORDER_PREFIX}(\\d+)$`);

// One-time change: give orders placed with the old random numbers an ORT number, oldest first.
function renumberOldOrders(db: Db) {
  const old = db.orders.filter((o) => !ORDER_NO.test(o.id));
  if (!old.length) return false;
  let seq = Math.max(db.orderSeq ?? 0, ...db.orders.map((o) => Number(ORDER_NO.exec(o.id)?.[1] ?? 0)));
  for (const o of [...old].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
    const id = formatNo(ORDER_PREFIX, ++seq);
    for (const t of db.transactions) if (t.orderId === o.id) t.orderId = id;
    o.formerId = o.id;
    o.id = id;
  }
  db.orderSeq = seq;
  return true;
}

/** Next order number: ORT001, ORT002 … and on past ORT999 with no limit. Call inside updateDb. */
export function nextOrderId(db: Db) {
  let id: string;
  do id = formatNo(ORDER_PREFIX, (db.orderSeq = (db.orderSeq ?? 0) + 1));
  while (db.orders.some((o) => o.id === id));
  return id;
}

async function save(db: Db) {
  // Vercel's servers don't keep files, so saving there needs the database.
  if (process.env.VERCEL) throw new Error("The database is not connected yet: add a Neon Postgres database to this project in Vercel → Storage.");
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${FILE}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(db, null, 1));
  await fs.rename(tmp, FILE); // replace in one step so a crash never leaves half a file
}

// Run reads and writes one at a time so two orders placed together cannot overwrite each other.
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.catch(() => {});
  return run;
}

export const readDb = () => serial(load);

/** True when data is kept in Postgres (e.g. on Vercel). */
export const usingDatabase = !!PG_URL;

export function updateDb<T>(fn: (db: Db) => T | Promise<T>): Promise<T> {
  if (PG_URL) return serial(() => updatePg(fn));
  return serial(async () => {
    const db = await loadFile();
    const result = await fn(db);
    await save(db);
    return result;
  });
}

export const newId = (prefix: string) =>
  prefix + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 5).toUpperCase();
