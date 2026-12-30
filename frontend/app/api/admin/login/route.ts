import { adminPassword, clearFailures, json, noteFailure, safeEqual, startAdminSession, tooManyAttempts } from "@/lib/server/auth";

export async function POST(req: Request) {
  if (tooManyAttempts("admin")) return json({ error: "Too many tries. Please wait 10 minutes." }, 429);
  const { password } = await req.json().catch(() => ({}));
  if (!safeEqual(String(password ?? ""), await adminPassword())) {
    noteFailure("admin");
    return json({ error: "Wrong admin password." }, 401);
  }
  clearFailures("admin");
  await startAdminSession();
  return json({ ok: true });
}
