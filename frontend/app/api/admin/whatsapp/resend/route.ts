import { isAdmin, json } from "@/lib/server/auth";
import { updateDb } from "@/lib/server/db";
import { deliver } from "@/lib/server/whatsapp";

// Send failed (or not-yet-connected) messages again: { ids: [...] }.
export async function POST(req: Request) {
  if (!(await isAdmin())) return json({ error: "Admin login required." }, 401);
  const b = await req.json().catch(() => ({}));
  const want = new Set<string>((Array.isArray(b.ids) ? b.ids : []).map(String));
  const ids = await updateDb((db) => db.messages.filter((m) => want.has(m.id) && ["failed", "not_connected", "queued"].includes(m.status) && (m.kind !== "image" || m.imageUrl)).map((m) => { m.status = "queued"; return m.id; }));
  if (!ids.length) return json({ error: "Nothing to resend." }, 400);
  await deliver(ids);
  return json({ ok: true, ids });
}
