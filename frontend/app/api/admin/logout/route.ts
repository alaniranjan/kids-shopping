import { ADMIN_COOKIE, endSession, json } from "@/lib/server/auth";

export async function POST() {
  await endSession(ADMIN_COOKIE);
  return json({ ok: true });
}
