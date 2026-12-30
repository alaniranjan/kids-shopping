import { isAdmin, json } from "@/lib/server/auth";
import { updateDb } from "@/lib/server/db";
import { deliver, queueTest, waConnected } from "@/lib/server/whatsapp";

// Send a test message to the owner numbers now and report what happened.
export async function POST() {
  if (!(await isAdmin())) return json({ error: "Admin login required." }, 401);
  const { ids, connected } = await updateDb((db) => ({ ids: queueTest(db), connected: waConnected(db.whatsapp) }));
  if (!ids.length) return json({ error: "Add an owner number first." }, 400);
  if (!connected) return json({ error: "WhatsApp is not connected yet — add the Phone number ID and access token, and switch it on." }, 400);
  await deliver(ids);
  return json({ ok: true, ids });
}
