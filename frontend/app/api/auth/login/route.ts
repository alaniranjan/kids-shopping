import { checkPassword, clearFailures, deviceOf, json, noteFailure, normPhone, publicCustomer, startCustomerSession, tooManyAttempts } from "@/lib/server/auth";
import { readDb, updateDb } from "@/lib/server/db";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const phone = normPhone(body.phone);
  const password = String(body.password ?? "");
  const key = "customer:" + phone;
  if (tooManyAttempts(key)) return json({ error: "Too many tries. Please wait 10 minutes and try again." }, 429);

  const customer = (await readDb()).customers.find((c) => c.phone === phone);
  if (!customer || !(await checkPassword(password, customer.passwordHash))) {
    noteFailure(key);
    return json({ error: "Wrong mobile number or password." }, 401);
  }
  clearFailures(key);
  // Record the login so the admin can see customer activity.
  const at = new Date().toISOString();
  await updateDb((db) => {
    const c = db.customers.find((x) => x.id === customer.id);
    if (!c) return;
    c.lastLoginAt = at;
    c.loginCount = (c.loginCount ?? 0) + 1;
    c.logins = [{ at, device: deviceOf(req) }, ...(c.logins ?? [])].slice(0, 20);
  });
  await startCustomerSession(customer.id);
  return json({ customer: publicCustomer(customer) });
}
