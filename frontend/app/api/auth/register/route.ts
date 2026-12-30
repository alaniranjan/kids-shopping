import { deviceOf, hashPassword, json, normPhone, publicCustomer, startCustomerSession } from "@/lib/server/auth";
import { newId, updateDb, type Customer } from "@/lib/server/db";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const name = String(body.name ?? "").trim().slice(0, 80);
  const phone = normPhone(body.phone);
  const email = String(body.email ?? "").trim().slice(0, 120);
  const password = String(body.password ?? "");

  if (!name) return json({ error: "Please enter your name." }, 400);
  if (!/^[6-9]\d{9}$/.test(phone)) return json({ error: "Please enter a valid 10-digit mobile number." }, 400);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "Please enter a valid email or leave it empty." }, 400);
  if (password.length < 6) return json({ error: "Password must be at least 6 characters." }, 400);

  const passwordHash = await hashPassword(password);
  const result = await updateDb((db) => {
    if (db.customers.some((c) => c.phone === phone)) return null;
    const now = new Date().toISOString();
    const customer: Customer = { id: newId("C"), name, phone, email, passwordHash, address: null, createdAt: now, lastLoginAt: now, loginCount: 1, logins: [{ at: now, device: deviceOf(req) }] };
    db.customers.push(customer);
    return customer;
  });
  if (!result) return json({ error: "An account with this mobile number already exists. Please log in." }, 409);

  await startCustomerSession(result.id);
  return json({ customer: publicCustomer(result) }, 201);
}
