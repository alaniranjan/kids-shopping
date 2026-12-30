// WhatsApp notification settings and message log types, shared by the admin panel and the server.
// Sending uses the official WhatsApp Business Platform (Meta Cloud API).

export type WhatsAppSettings = {
  enabled: boolean;
  phoneNumberId: string; // from Meta: WhatsApp > API setup > "Phone number ID"
  accessToken: string; // secret; never sent to the browser. LF_WHATSAPP_TOKEN in the environment overrides it.
  apiVersion: string; // Graph API version, e.g. "v21.0"
  ownerNumbers: string[]; // 10-digit mobile numbers that get every new order
  notifyOwner: boolean;
  notifyCustomer: boolean;
  sendImages: boolean; // product photos to the owner (needs a public https site address)
  mode: "text" | "template";
  language: string; // template language code, e.g. "en"
  templates: { ownerNewOrder: string; orderPlaced: string; orderUpdate: string };
  siteUrl: string; // public address of the shop, used for tracking links and photos
};

export const DEFAULT_WHATSAPP: WhatsAppSettings = {
  enabled: false,
  phoneNumberId: "",
  accessToken: "",
  apiVersion: "v21.0",
  // Owner numbers are set in the admin (WhatsApp page), or on the server with LF_OWNER_NUMBERS="9xxxxxxxxx,9xxxxxxxxx".
  ownerNumbers: (typeof process !== "undefined" ? process.env.LF_OWNER_NUMBERS ?? "" : "").split(",").map((n) => n.replace(/\D/g, "").slice(-10)).filter((n) => n.length === 10),
  notifyOwner: true,
  notifyCustomer: true,
  sendImages: true,
  mode: "text",
  language: "en",
  templates: { ownerNewOrder: "lf_owner_new_order", orderPlaced: "lf_order_placed", orderUpdate: "lf_order_update" },
  siteUrl: "http://localhost:3000",
};

/** Text to paste into Meta when creating the three message templates (category: Utility). */
export const TEMPLATE_TEXT = {
  ownerNewOrder: "New order {{1}} from {{2}}. Items: {{3}}. Total: {{4}}. Delivery: {{5}}. Open in admin: {{6}}",
  orderPlaced: "Hi {{1}}, your Little Factory order {{2}} is placed! Items: {{3}}. Total: {{4}}. Track it live: {{5}}",
  orderUpdate: "Hi {{1}}, update on your Little Factory order {{2}}: {{3}}. Track it live: {{4}}",
};

export type WaStatus = "queued" | "sent" | "failed" | "not_connected" | "skipped";

export type WaMessage = {
  id: string;
  at: string;
  to: string; // 10-digit number
  role: "owner" | "customer";
  orderId?: string;
  event: string; // e.g. "placed", "confirmed", "cancelled", "test"
  kind: "text" | "template" | "image";
  body: string; // what the person reads (template messages: filled-in text)
  imageUrl?: string;
  template?: { name: string; params: string[] };
  status: WaStatus;
  error?: string;
  waId?: string; // message id returned by WhatsApp
  sentAt?: string;
  tries?: number;
};

export const WA_STATUS_LABEL: Record<WaStatus, string> = {
  queued: "Sending…", sent: "Sent", failed: "Failed", not_connected: "Not sent — WhatsApp not connected", skipped: "Skipped",
};

/** Settings safe to show in the browser: the token is replaced by its last 4 characters. */
export type PublicWhatsApp = Omit<WhatsAppSettings, "accessToken"> & { tokenSet: boolean; tokenHint: string; tokenFromEnv: boolean; connected: boolean };
