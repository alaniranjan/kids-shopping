// Automatic WhatsApp messages for orders, sent with the WhatsApp Business Platform (Meta Cloud API).
//
// How it works: while an order changes (inside updateDb) we *queue* the messages in db.messages, so every
// message is recorded in the admin panel even if sending fails. After the response is sent, deliver()
// sends the queued messages and records "sent" or the error. Failed messages can be resent from the admin.
import { newId, readDb, updateDb, type Db, type DbOrder } from "./db";
import { DEFAULT_WHATSAPP, type PublicWhatsApp, type WaMessage, type WhatsAppSettings } from "@/lib/whatsapp";
import type { ReturnRequest } from "@/lib/returns";
import { SHOP } from "@/lib/config";

const MAX_LOG = 3000;
const rupees = (n: number) => "₹" + n.toLocaleString("en-IN");

export const waToken = (s: WhatsAppSettings) => process.env.LF_WHATSAPP_TOKEN || s.accessToken;
export const waConnected = (s: WhatsAppSettings) => s.enabled && !!s.phoneNumberId && !!waToken(s);

export function publicWhatsApp(s: WhatsAppSettings): PublicWhatsApp {
  const { accessToken, ...rest } = s;
  const t = waToken(s);
  return { ...rest, tokenSet: !!t, tokenHint: t ? `••••${t.slice(-4)}` : "", tokenFromEnv: !!process.env.LF_WHATSAPP_TOKEN, connected: waConnected(s) };
}

export function cleanWhatsApp(b: Partial<WhatsAppSettings> & { clearToken?: boolean }, cur: WhatsAppSettings): WhatsAppSettings | { error: string } {
  const s = { ...cur, ...b, templates: { ...cur.templates, ...(b.templates ?? {}) } };
  const ownerNumbers = [...new Set((Array.isArray(s.ownerNumbers) ? s.ownerNumbers : []).map((n) => String(n).replace(/\D/g, "").slice(-10)).filter(Boolean))];
  for (const n of ownerNumbers) if (!/^[6-9]\d{9}$/.test(n)) return { error: `${n} is not a valid 10-digit Indian mobile number.` };
  if (ownerNumbers.length > 5) return { error: "Up to 5 owner numbers." };
  const phoneNumberId = String(s.phoneNumberId ?? "").replace(/\D/g, "");
  const siteUrl = String(s.siteUrl ?? "").trim().replace(/\/+$/, "");
  if (siteUrl && !/^https?:\/\/[^\s/]+/.test(siteUrl)) return { error: "Site address must start with https:// (or http:// for testing)." };
  if (!/^v\d+\.\d+$/.test(s.apiVersion)) return { error: "API version looks like v21.0." };
  const name = (v: string) => String(v ?? "").trim().toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 60);
  // A new token replaces the old one; an empty field keeps it.
  const accessToken = b.clearToken ? "" : typeof b.accessToken === "string" && b.accessToken.trim() ? b.accessToken.trim() : cur.accessToken;
  return {
    enabled: !!s.enabled, phoneNumberId, accessToken, apiVersion: s.apiVersion, ownerNumbers,
    notifyOwner: !!s.notifyOwner, notifyCustomer: !!s.notifyCustomer, sendImages: !!s.sendImages,
    mode: s.mode === "template" ? "template" : "text", language: String(s.language || "en").trim().slice(0, 10),
    templates: { ownerNewOrder: name(s.templates.ownerNewOrder), orderPlaced: name(s.templates.orderPlaced), orderUpdate: name(s.templates.orderUpdate) },
    siteUrl: siteUrl || DEFAULT_WHATSAPP.siteUrl,
  };
}

// ── What each message says ───────────────────────────────────────────────
const trackLink = (s: WhatsAppSettings, o: DbOrder) => `${s.siteUrl}/account?order=${o.id}`;
const adminLink = (s: WhatsAppSettings, o: DbOrder) => `${s.siteUrl}/admin?p=orders&id=${o.id}`;
const itemsShort = (o: DbOrder) => o.items.map((it) => `${it.name} × ${it.qty} (${rupees(it.price * it.qty)})`).join("; ");
const deliveryShort = (o: DbOrder) =>
  o.mode === "pickup" ? `Store pickup, ${o.slot}` : `${o.speed === "express" ? "Express delivery" : "Home delivery"}, ${o.slot}, ${o.address.line}${o.address.pincode ? ` ${o.address.pincode}` : ""}`;
/** WhatsApp template values can't contain new lines, tabs or long runs of spaces. */
const param = (t: string) => t.replace(/[\r\n\t]+/g, " · ").replace(/ {2,}/g, " ").trim().slice(0, 900) || "-";

function money(o: DbOrder) {
  return [
    `Subtotal: ${rupees(o.subtotal)}`,
    `${o.mode === "pickup" ? "Pickup" : o.speed === "express" ? "Express delivery" : "Delivery"}: ${o.deliveryFee ? rupees(o.deliveryFee) : "FREE"}`,
    ...(o.surcharge ? [`${o.surchargeLabel ?? "Surge charge"}: ${rupees(o.surcharge)}`] : []),
    `*Total: ${rupees(o.total)}* (${o.payment})`,
  ];
}

function ownerNewOrderText(s: WhatsAppSettings, o: DbOrder, customerName: string) {
  return [
    `🛒 *New order ${o.id}*`,
    `${new Date(o.createdAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })}`,
    "",
    `👤 ${customerName} · ${o.address.phone}`,
    "",
    ...o.items.map((it, i) => `${i + 1}. ${it.name} (${it.id}) × ${it.qty} = ${rupees(it.price * it.qty)}`),
    "",
    ...money(o),
    "",
    o.mode === "pickup" ? `🏬 Store pickup · ${o.slot}` : `${o.speed === "express" ? "⚡ Express delivery" : "🛵 Home delivery"} · ${o.slot}`,
    ...(o.mode === "delivery" ? [`📍 ${o.address.name}, ${o.address.line}${o.address.landmark ? `, near ${o.address.landmark}` : ""}, ${o.address.pincode}`, ...(o.zoneName ? [`Zone: ${o.zoneName}${o.distanceKm !== undefined ? ` · ${o.distanceKm} km` : ""}`] : []), ...(o.mapLink ? [`Map: ${o.mapLink}`] : [])] : []),
    "",
    `Open in admin: ${adminLink(s, o)}`,
  ].join("\n");
}

function customerPlacedText(s: WhatsAppSettings, o: DbOrder) {
  return [
    `✅ *Order placed — ${SHOP.name}*`,
    `Hi ${o.address.name}, thank you! Your order *${o.id}* is placed.`,
    "",
    ...o.items.map((it, i) => `${i + 1}. ${it.name} × ${it.qty} = ${rupees(it.price * it.qty)}`),
    "",
    ...money(o),
    o.mode === "pickup" ? `🏬 Store pickup · ${o.slot}` : `${o.speed === "express" ? "⚡ Express delivery" : "🛵 Delivery"} · ${o.slot}`,
    "",
    `Track your order live: ${trackLink(s, o)}`,
    "We'll message you here at every step.",
  ].join("\n");
}

/** One-line status for each event, as the customer reads it. */
function statusLine(o: DbOrder, event: string, r?: ReturnRequest): string | null {
  const pickup = o.mode === "pickup";
  switch (event) {
    case "confirmed": return "✅ Confirmed by the store. We're getting it ready.";
    case "packed": return "📦 Packed and ready to go.";
    case "ready": return pickup ? "🏬 Ready for pickup at our store." : o.speed === "express" ? "⚡ Out for express delivery — arriving soon." : "🛵 Out for delivery.";
    case "completed": return pickup ? "🎉 Collected. Thank you for shopping with us!" : "🎉 Delivered. Thank you for shopping with us!";
    case "cancelled": return o.cancelledBy === "customer" ? `❌ Cancelled as you asked${o.cancelReason ? ` (${o.cancelReason})` : ""}.` : `❌ Cancelled by the store${o.cancelReason ? `: ${o.cancelReason}` : ""}. Sorry about that — message us with any questions.`;
    case "placed_again": return "↩️ Your order is active again.";
    case "paid": return `💰 Payment of ${rupees(o.total)} received. Thank you!`;
    case "refunded": return "💸 Your refund has been recorded.";
    case "return_requested": return r ? `🔁 We got your ${r.kind} request ${r.id}. We'll contact you soon to arrange the pickup.` : null;
    case "return_approved": return r ? `🔁 ${r.kind === "exchange" ? "Exchange" : "Return"} ${r.id} approved. Keep the item ready with its box — we'll pick it up.` : null;
    case "return_rejected": return r ? `🔁 ${r.kind === "exchange" ? "Exchange" : "Return"} ${r.id} was not accepted${r.adminNote ? `: ${r.adminNote}` : ""}.` : null;
    case "return_completed": return r ? (r.kind === "exchange" ? `🔁 Exchange ${r.id} done — your replacement is on its way.` : `🔁 Return ${r.id} done${r.refundAmount ? ` — ${rupees(r.refundAmount)} refunded` : ""}.`) : null;
    default: return null;
  }
}

// ── Queue messages (call inside updateDb) ────────────────────────────────
function push(db: Db, m: Omit<WaMessage, "id" | "at" | "status">): string {
  const connected = waConnected(db.whatsapp);
  const msg: WaMessage = { ...m, id: newId("W"), at: new Date().toISOString(), status: connected ? "queued" : "not_connected" };
  db.messages.push(msg);
  if (db.messages.length > MAX_LOG) db.messages.splice(0, db.messages.length - MAX_LOG);
  return msg.id;
}

/** A photo link WhatsApp can fetch: only from a public https site address. */
function photoUrl(s: WhatsAppSettings, image?: string) {
  if (!image) return null;
  if (/^https:\/\//.test(image)) return image;
  if (!/^https:\/\//.test(s.siteUrl) || /localhost|127\.0\.0\.1/.test(s.siteUrl)) return null;
  return s.siteUrl + (image.startsWith("/") ? image : `/${image}`);
}

/**
 * Queue the WhatsApp messages for an order event. Returns the message ids to send with deliver().
 * Events: "placed", order statuses ("confirmed", "packed", "ready", "completed", "cancelled"), "paid", "refunded",
 * and return events ("return_requested", "return_approved", "return_rejected", "return_completed").
 */
export function queueOrderMessages(db: Db, o: DbOrder, event: string, r?: ReturnRequest): string[] {
  const s = db.whatsapp;
  const ids: string[] = [];
  const customer = db.customers.find((c) => c.id === o.customerId);
  const name = customer?.name || o.address.name;
  const custPhone = o.address.phone || customer?.phone || "";
  const tpl = s.mode === "template";

  if (event === "placed") {
    if (s.notifyOwner) for (const to of s.ownerNumbers) {
      const params = [o.id, `${name} (${o.address.phone})`, itemsShort(o), `${rupees(o.total)} (${o.payment})`, deliveryShort(o), adminLink(s, o)].map(param);
      ids.push(push(db, { to, role: "owner", orderId: o.id, event, kind: tpl ? "template" : "text", body: ownerNewOrderText(s, o, name), template: tpl ? { name: s.templates.ownerNewOrder, params } : undefined }));
      // Each item's photo with its details. Photos need a public https site address.
      if (s.sendImages) for (const it of o.items) {
        const url = photoUrl(s, db.products.find((p) => p.id === it.id)?.image || it.image);
        const caption = `${o.id} · ${it.name} (${it.id})\n${it.qty} × ${rupees(it.price)} = ${rupees(it.price * it.qty)}`;
        if (url) ids.push(push(db, { to, role: "owner", orderId: o.id, event, kind: "image", body: caption, imageUrl: url }));
        else {
          const id = push(db, { to, role: "owner", orderId: o.id, event, kind: "image", body: caption });
          const m = db.messages.find((x) => x.id === id)!;
          m.status = "skipped";
          m.error = it.image ? "Photos are sent only when the shop has a public https address (Settings → WhatsApp → Site address)." : "This product has no photo.";
        }
      }
    }
    if (s.notifyCustomer && custPhone) {
      const params = [name, o.id, itemsShort(o), `${rupees(o.total)} (${o.payment})`, trackLink(s, o)].map(param);
      ids.push(push(db, { to: custPhone, role: "customer", orderId: o.id, event, kind: tpl ? "template" : "text", body: customerPlacedText(s, o), template: tpl ? { name: s.templates.orderPlaced, params } : undefined }));
    }
    return ids.filter((id) => db.messages.find((m) => m.id === id)?.status !== "skipped");
  }

  const line = statusLine(o, event, r);
  if (!line) return ids;
  if (s.notifyCustomer && custPhone) {
    const body = `*${SHOP.name} · Order ${o.id}*\n${line}\n\nTrack your order live: ${trackLink(s, o)}`;
    ids.push(push(db, { to: custPhone, role: "customer", orderId: o.id, event, kind: tpl ? "template" : "text", body, template: tpl ? { name: s.templates.orderUpdate, params: [name, o.id, line, trackLink(s, o)].map(param) } : undefined }));
  }
  // The owner also hears when a customer cancels or asks for a return / exchange.
  const ownerLine = event === "cancelled" && o.cancelledBy === "customer" ? `❌ ${name} cancelled order ${o.id}${o.cancelReason ? ` (${o.cancelReason})` : ""}. Items are back in stock.`
    : event === "return_requested" && r && r.by === "customer" ? `🔁 ${name} asked for a${r.kind === "exchange" ? "n exchange" : " return"} (${r.id}) on order ${o.id}: ${r.items.map((it) => `${it.name} × ${it.qty}`).join(", ")} · ${r.reason}${r.note ? ` · “${r.note}”` : ""}`
    : null;
  if (ownerLine && s.notifyOwner) for (const to of s.ownerNumbers) {
    const body = `*${SHOP.name} · Order ${o.id}*\n${ownerLine}\n\nOpen in admin: ${adminLink(s, o)}`;
    ids.push(push(db, { to, role: "owner", orderId: o.id, event, kind: tpl ? "template" : "text", body, template: tpl ? { name: s.templates.orderUpdate, params: ["team", o.id, ownerLine, adminLink(s, o)].map(param) } : undefined }));
  }
  return ids;
}

/** Queue a test message to the owner numbers (Settings → WhatsApp → Send test). */
export function queueTest(db: Db): string[] {
  const s = db.whatsapp;
  const body = `👋 Test from ${SHOP.name}. WhatsApp order alerts are working!`;
  return s.ownerNumbers.map((to) => push(db, {
    to, role: "owner", event: "test", kind: s.mode === "template" ? "template" : "text", body,
    template: s.mode === "template" ? { name: s.templates.orderUpdate, params: ["team", "TEST", "This is a test message — order alerts are working", s.siteUrl].map(param) } : undefined,
  }));
}

// ── Sending ──────────────────────────────────────────────────────────────
async function callApi(s: WhatsAppSettings, m: WaMessage) {
  const base = process.env.LF_WHATSAPP_API_BASE || "https://graph.facebook.com";
  const payload =
    m.kind === "image" ? { type: "image", image: { link: m.imageUrl, caption: m.body } }
    : m.kind === "template" && m.template ? { type: "template", template: { name: m.template.name, language: { code: s.language }, components: [{ type: "body", parameters: m.template.params.map((text) => ({ type: "text", text })) }] } }
    : { type: "text", text: { body: m.body, preview_url: true } };
  const res = await fetch(`${base}/${s.apiVersion}/${s.phoneNumberId}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${waToken(s)}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", to: `91${m.to}`, ...payload }),
    signal: AbortSignal.timeout(15_000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = data?.error;
    const hint = e?.code === 131047 || /24 hours|re-engagement/i.test(e?.message ?? "")
      ? " — this number hasn't messaged your WhatsApp Business number in the last 24 hours. Switch to template messages, or ask them to send “hi” first."
      : e?.code === 190 ? " — the access token is wrong or expired." : "";
    throw new Error(`${e?.message || `WhatsApp error ${res.status}`}${e?.code ? ` (code ${e.code})` : ""}${hint}`);
  }
  return data?.messages?.[0]?.id as string | undefined;
}

/** Send queued messages, one after another (the owner's text arrives before the photos). */
export async function deliver(ids: string[]) {
  if (!ids.length) return;
  const db = await readDb();
  const s = db.whatsapp;
  for (const id of ids) {
    const m = db.messages.find((x) => x.id === id);
    if (!m || (m.status !== "queued" && m.status !== "failed")) continue;
    let patch: Partial<WaMessage>;
    if (!waConnected(s)) patch = { status: "not_connected", error: undefined };
    else {
      try { patch = { status: "sent", waId: await callApi(s, m), sentAt: new Date().toISOString(), error: undefined }; }
      catch (e) { patch = { status: "failed", error: (e as Error).message.slice(0, 400) }; }
    }
    await updateDb((d) => {
      const x = d.messages.find((y) => y.id === id);
      if (x) Object.assign(x, patch, { tries: (x.tries ?? 0) + 1 });
    });
  }
}

