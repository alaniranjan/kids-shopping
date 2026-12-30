import { currentCustomer, json, normPhone, publicCustomer } from "@/lib/server/auth";
import { readDb, updateDb } from "@/lib/server/db";

// The logged-in customer with their orders (newest first).
export async function GET() {
  const customer = await currentCustomer();
  if (!customer) return json({ customer: null, orders: [] });
  const orders = (await readDb()).orders.filter((o) => o.customerId === customer.id).reverse();
  return json({ customer: publicCustomer(customer), orders });
}

// Update name, email or saved address.
export async function PUT(req: Request) {
  const me = await currentCustomer();
  if (!me) return json({ error: "Please log in." }, 401);
  const body = await req.json().catch(() => ({}));
  const updated = await updateDb((db) => {
    const c = db.customers.find((x) => x.id === me.id)!;
    if (typeof body.name === "string" && body.name.trim()) c.name = body.name.trim().slice(0, 80);
    if (typeof body.email === "string") c.email = body.email.trim().slice(0, 120);
    if (body.address && typeof body.address === "object") {
      const a = body.address;
      c.address = {
        name: String(a.name ?? c.name).slice(0, 80), phone: normPhone(a.phone) || c.phone,
        line: String(a.line ?? "").slice(0, 300), landmark: String(a.landmark ?? "").slice(0, 120),
        pincode: String(a.pincode ?? "").replace(/\D/g, "").slice(0, 6),
      };
    }
    return c;
  });
  return json({ customer: publicCustomer(updated) });
}
