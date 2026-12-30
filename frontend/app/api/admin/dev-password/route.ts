import { adminPassword, json } from "@/lib/server/auth";

// Shows the admin password on the login screen while testing.
// Only when the server is started with LF_SHOW_ADMIN_PASSWORD=1, and never in production.
// Start it that way only with `next dev -H 127.0.0.1`, so other devices cannot reach it.
export async function GET() {
  if (process.env.NODE_ENV === "production" || process.env.LF_SHOW_ADMIN_PASSWORD !== "1") return json({ password: null });
  return json({ password: await adminPassword() });
}
