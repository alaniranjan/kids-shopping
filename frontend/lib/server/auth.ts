import { createHmac, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { DATA_DIR, readDb, type Customer } from "./db";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

export const CUSTOMER_COOKIE = "lf_customer";
export const ADMIN_COOKIE = "lf_admin";
const CUSTOMER_DAYS = 30;
const ADMIN_HOURS = 12;

// A secret saved once in the data folder (or given as LF_SESSION_SECRET) signs login cookies.
async function fileSecret(name: string, envValue: string | undefined, make: () => string) {
  if (envValue) return envValue;
  if (process.env.VERCEL) throw new Error(`Missing setting: add ${name === "admin-password.txt" ? "LF_ADMIN_PASSWORD" : "LF_SESSION_SECRET"} in Vercel → Project → Settings → Environment Variables.`);
  const file = path.join(DATA_DIR, name);
  try {
    return (await fs.readFile(file, "utf8")).trim();
  } catch {
    const value = make();
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(file, value + "\n", { mode: 0o600, flag: "wx" }).catch(() => {});
    return (await fs.readFile(file, "utf8")).trim();
  }
}

const sessionSecret = () => fileSecret("session-secret.txt", process.env.LF_SESSION_SECRET, () => randomBytes(32).toString("hex"));

// Admin password: set LF_ADMIN_PASSWORD, or one is generated in .data/admin-password.txt on first use.
export const adminPassword = () =>
  fileSecret("admin-password.txt", process.env.LF_ADMIN_PASSWORD, () => randomBytes(9).toString("base64url"));

export async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  const key = await scrypt(pw, salt, 64);
  return `scrypt:${salt.toString("hex")}:${key.toString("hex")}`;
}

export async function checkPassword(pw: string, stored: string) {
  const [, salt, key] = stored.split(":");
  if (!salt || !key) return false;
  const got = await scrypt(pw, Buffer.from(salt, "hex"), 64);
  return timingSafeEqual(got, Buffer.from(key, "hex"));
}

export function safeEqual(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

async function sign(payload: string) {
  return createHmac("sha256", await sessionSecret()).update(payload).digest("base64url");
}

// Cookie value: <subject>.<expiry ms>.<signature>
async function makeToken(subject: string, ms: number) {
  const body = `${subject}.${Date.now() + ms}`;
  return `${body}.${await sign(body)}`;
}

async function readToken(value: string | undefined) {
  if (!value) return null;
  const i = value.lastIndexOf(".");
  const body = value.slice(0, i), sig = value.slice(i + 1);
  const [subject, exp] = body.split(".");
  if (!subject || !exp || Number(exp) < Date.now()) return null;
  return safeEqual(sig, await sign(body)) ? subject : null;
}

const cookieOptions = (maxAgeSec: number) => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: maxAgeSec,
});

export async function startCustomerSession(customerId: string) {
  const ms = CUSTOMER_DAYS * 86400_000;
  (await cookies()).set(CUSTOMER_COOKIE, await makeToken(customerId, ms), cookieOptions(ms / 1000));
}

export async function startAdminSession() {
  const ms = ADMIN_HOURS * 3600_000;
  (await cookies()).set(ADMIN_COOKIE, await makeToken("admin", ms), cookieOptions(ms / 1000));
}

export async function endSession(name: string) {
  (await cookies()).set(name, "", { ...cookieOptions(0), maxAge: 0 });
}

export async function currentCustomer(): Promise<Customer | null> {
  const id = await readToken((await cookies()).get(CUSTOMER_COOKIE)?.value);
  if (!id) return null;
  return (await readDb()).customers.find((c) => c.id === id) ?? null;
}

export async function isAdmin() {
  return (await readToken((await cookies()).get(ADMIN_COOKIE)?.value)) === "admin";
}

export const publicCustomer = ({ passwordHash, ...c }: Customer) => c; // eslint-disable-line @typescript-eslint/no-unused-vars

export const normPhone = (p: unknown) => String(p ?? "").replace(/\D/g, "").slice(-10);

// Small in-memory limit on login attempts per key (e.g. phone or "admin").
const attempts = new Map<string, { n: number; until: number }>();
export function tooManyAttempts(key: string) {
  const a = attempts.get(key);
  return !!a && a.n >= 5 && a.until > Date.now();
}
export function noteFailure(key: string) {
  const a = attempts.get(key);
  const fresh = !a || a.until < Date.now();
  attempts.set(key, { n: fresh ? 1 : a.n + 1, until: Date.now() + 10 * 60_000 });
}
export const clearFailures = (key: string) => attempts.delete(key);

export const json = (data: unknown, status = 200) => Response.json(data, { status });

// A short, readable device description from the browser's user-agent, e.g. "Chrome on Android".
export function deviceOf(req: Request) {
  const ua = req.headers.get("user-agent") ?? "";
  const os = /Android/i.test(ua) ? "Android" : /iPhone|iPad/i.test(ua) ? "iPhone/iPad" : /Windows/i.test(ua) ? "Windows" : /Mac OS X/i.test(ua) ? "Mac" : /Linux/i.test(ua) ? "Linux" : "Unknown device";
  const browser = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Browser";
  return `${browser} on ${os}`;
}
