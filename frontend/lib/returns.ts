// Shared rules for order numbers, cancelling, returns and exchanges.
// Used by the shop, the admin panel and the server, so all three always agree.

export const ORDER_PREFIX = "ORT";
export const RETURN_PREFIX = "RET";
/** ORT001, ORT002 … ORT999, ORT1000 … (no upper limit). */
export const formatNo = (prefix: string, n: number) => prefix + String(n).padStart(3, "0");

/** Days after delivery that a customer can ask for a return or exchange. */
export const RETURN_DAYS = 7;

export const CANCEL_REASONS = ["Ordered by mistake", "Want to change items or quantity", "Delivery time does not suit me", "Found it cheaper elsewhere", "Other reason"];
export const RETURN_REASONS = ["Damaged or broken", "Wrong item sent", "Missing parts", "Not as described", "Not right for my child's age", "Changed my mind"];

export type ReturnKind = "return" | "exchange";
export type ReturnStatus = "requested" | "approved" | "completed" | "rejected";
export type ReturnItem = { id: string; name: string; qty: number; price: number };

export type ReturnRequest = {
  id: string; // RET001 …
  kind: ReturnKind; // return = money back, exchange = same item replaced
  items: ReturnItem[];
  reason: string;
  note: string;
  status: ReturnStatus;
  by: "customer" | "admin";
  createdAt: string;
  updatedAt: string;
  refundAmount?: number;
  restocked?: boolean;
  adminNote?: string;
};

export const KIND_LABEL: Record<ReturnKind, string> = { return: "Return & refund", exchange: "Exchange" };
export const RETURN_STATUS_LABEL: Record<ReturnStatus, string> = { requested: "Requested", approved: "Approved", completed: "Completed", rejected: "Rejected" };

type OrderLike = {
  status: string;
  items: { id: string; name: string; qty: number; price: number }[];
  history: { at: string; status: string; by: string; note?: string }[];
  returns?: ReturnRequest[];
};

/** The customer may cancel until the store has packed the order. */
export const canCancel = (o: OrderLike) => o.status === "placed" || o.status === "confirmed";

/** When the order was delivered or collected (latest time it was marked completed). */
export function deliveredAt(o: OrderLike): string | undefined {
  if (o.status !== "completed") return undefined;
  return [...o.history].reverse().find((h) => h.status === "completed")?.at;
}

export function returnDeadline(o: OrderLike): Date | null {
  const at = deliveredAt(o);
  return at ? new Date(new Date(at).getTime() + RETURN_DAYS * 86400_000) : null;
}

/** Units of each item that can still be returned (ordered minus already asked for, rejected requests not counted). */
export function returnable(o: OrderLike): ReturnItem[] {
  return o.items
    .map((it) => {
      const used = (o.returns ?? []).filter((r) => r.status !== "rejected").reduce((n, r) => n + (r.items.find((x) => x.id === it.id)?.qty ?? 0), 0);
      return { id: it.id, name: it.name, price: it.price, qty: it.qty - used };
    })
    .filter((it) => it.qty > 0);
}

/** Can the customer ask for a return/exchange right now? (The admin is not limited by the time window.) */
export function canRequestReturn(o: OrderLike, now = Date.now()) {
  const end = returnDeadline(o);
  return !!end && now <= end.getTime() && returnable(o).length > 0;
}

export const openReturns = (o: OrderLike) => (o.returns ?? []).filter((r) => r.status === "requested" || r.status === "approved");
