import { CUSTOMER_COOKIE, endSession, json } from "@/lib/server/auth";

export async function POST() {
  await endSession(CUSTOMER_COOKIE);
  return json({ ok: true });
}
