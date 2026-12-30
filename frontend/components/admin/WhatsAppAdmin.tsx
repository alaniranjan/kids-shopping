"use client";

// Admin: connect WhatsApp, choose who gets order alerts, and see every message that was sent (or failed).
import { useCallback, useEffect, useState } from "react";
import { Copy, MessageCircle, Plus, RefreshCw, Save, Send, Trash2 } from "lucide-react";
import { api } from "@/lib/auth-client";
import { TEMPLATE_TEXT, WA_STATUS_LABEL, type PublicWhatsApp, type WaMessage, type WaStatus } from "@/lib/whatsapp";
import { Badge, Button, Card, Empty, PageHeader, field, td, th } from "./ui";

const label = "block text-xs font-medium text-slate-700";
const TONE: Record<WaStatus, "green" | "yellow" | "red" | "gray" | "blue"> = { sent: "green", queued: "blue", failed: "red", not_connected: "yellow", skipped: "gray" };
const EVENT: Record<string, string> = {
  placed: "Order placed", confirmed: "Confirmed", packed: "Packed", ready: "Out for delivery / ready", completed: "Delivered", cancelled: "Cancelled",
  placed_again: "Order active again", paid: "Payment received", refunded: "Refunded", test: "Test",
  return_requested: "Return / exchange asked", return_approved: "Return approved", return_rejected: "Return rejected", return_completed: "Return completed",
};
const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });

type Form = PublicWhatsApp & { accessToken?: string; clearToken?: boolean };

export default function WhatsAppAdmin({ notify, go }: { notify: (m: string) => void; go: (order: string) => void }) {
  const [s, setS] = useState<Form | null>(null);
  const [msgs, setMsgs] = useState<WaMessage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState("");
  const [num, setNum] = useState("");

  const load = useCallback(async () => {
    const d = await api<{ settings: PublicWhatsApp; messages: WaMessage[] }>("/api/admin/whatsapp");
    setS((cur) => cur ?? d.settings);
    setMsgs(d.messages);
  }, []);
  useEffect(() => { load().catch((e) => setError(e.message)); }, [load]);
  // Keep the log fresh while messages are still sending.
  useEffect(() => {
    if (!msgs.some((m) => m.status === "queued")) return;
    const t = setTimeout(() => load().catch(() => {}), 3000);
    return () => clearTimeout(t);
  }, [msgs, load]);

  if (!s) return <p className="p-8 text-center text-slate-500">{error ?? "Loading…"}</p>;
  const set = (patch: Partial<Form>) => setS({ ...s, ...patch });

  const save = async () => {
    setError(null); setBusy("save");
    try {
      const d = await api<{ settings: PublicWhatsApp }>("/api/admin/whatsapp", s, "PUT");
      setS(d.settings); notify("WhatsApp settings saved");
    } catch (e) { setError((e as Error).message); }
    setBusy("");
  };
  const test = async () => {
    setError(null); setBusy("test");
    try { await api("/api/admin/whatsapp/test", {}); notify("Test sent — check the log below"); }
    catch (e) { setError((e as Error).message); }
    await load(); setBusy("");
  };
  const resend = async (ids: string[]) => {
    setBusy("resend");
    try { await api("/api/admin/whatsapp/resend", { ids }); notify("Sent again — check the status"); }
    catch (e) { notify((e as Error).message); }
    await load(); setBusy("");
  };
  const addNum = () => {
    const n = num.replace(/\D/g, "").slice(-10);
    if (!/^[6-9]\d{9}$/.test(n)) return setError("Enter a 10-digit mobile number.");
    setError(null); set({ ownerNumbers: [...new Set([...s.ownerNumbers, n])] }); setNum("");
  };
  const copy = (t: string) => { navigator.clipboard?.writeText(t); notify("Copied"); };
  const unsent = msgs.filter((m) => m.status === "failed" || m.status === "not_connected").map((m) => m.id);
  const localSite = !/^https:\/\//.test(s.siteUrl) || /localhost|127\.0\.0\.1/.test(s.siteUrl);

  return (
    <>
      <PageHeader title="WhatsApp" sub="Order alerts to you, and live order updates to customers — sent automatically."
        actions={<>
          <Button onClick={test} disabled={!!busy}><Send className="size-4" />{busy === "test" ? "Sending…" : "Send test"}</Button>
          <Button primary onClick={save} disabled={!!busy}><Save className="size-4" />{busy === "save" ? "Saving…" : "Save"}</Button>
        </>} />
      {error && <p className="mb-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm font-medium text-rose-800">{error}</p>}

      <div className={`mb-4 flex items-start gap-3 rounded-xl border p-4 text-sm ${s.connected ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-amber-200 bg-amber-50 text-amber-900"}`}>
        <MessageCircle className="mt-0.5 size-5 shrink-0" />
        {s.connected
          ? <p><b>Connected.</b> New orders, status changes, cancellations and returns are sent on WhatsApp automatically. Every message is listed below.</p>
          : <p><b>Not connected yet — messages are recorded below but not sent.</b> Connect your WhatsApp Business number (Meta Cloud API) below, switch it on, and press Save. Then use “Resend all unsent” to send what was recorded.</p>}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Who gets messages">
          <p className={label}>Owner numbers — every new order, customer cancellations and return requests</p>
          <ul className="mt-2 space-y-1.5">
            {s.ownerNumbers.map((n) => (
              <li key={n} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 text-sm">
                <span className="flex-1 font-semibold">+91 {n.slice(0, 5)} {n.slice(5)}</span>
                <button onClick={() => set({ ownerNumbers: s.ownerNumbers.filter((x) => x !== n) })} className="rounded p-1 text-slate-500 hover:bg-rose-50 hover:text-rose-600" aria-label={`Remove ${n}`}><Trash2 className="size-3.5" /></button>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex gap-2">
            <input className={field} inputMode="tel" placeholder="Add a 10-digit number" value={num} onChange={(e) => setNum(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addNum()} />
            <Button onClick={addNum}><Plus className="size-4" />Add</Button>
          </div>
          <div className="mt-4 space-y-2 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" checked={s.notifyOwner} onChange={(e) => set({ notifyOwner: e.target.checked })} />Send new orders to the owner numbers</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={s.sendImages} onChange={(e) => set({ sendImages: e.target.checked })} />Include a photo of every ordered item</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={s.notifyCustomer} onChange={(e) => set({ notifyCustomer: e.target.checked })} />Send customers “order placed” and every status update, with a live tracking link</label>
          </div>
          <label className={`${label} mt-4`}>Site address (for tracking links and photos)
            <input className={`${field} mt-1`} value={s.siteUrl} onChange={(e) => set({ siteUrl: e.target.value })} placeholder="https://www.yourshop.in" />
          </label>
          {localSite && <p className="mt-1 text-xs text-amber-700">This is a local address: links work only on this computer, and WhatsApp can&apos;t fetch photos from it. Put your public https address here once the shop is online.</p>}
        </Card>

        <Card title="Connection (WhatsApp Business Platform)">
          <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" className="size-4" checked={s.enabled} onChange={(e) => set({ enabled: e.target.checked })} />Send messages automatically</label>
          <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_110px]">
            <label className={label}>Phone number ID<input className={`${field} mt-1`} inputMode="numeric" value={s.phoneNumberId} onChange={(e) => set({ phoneNumberId: e.target.value })} placeholder="e.g. 123456789012345" /></label>
            <label className={label}>API version<input className={`${field} mt-1`} value={s.apiVersion} onChange={(e) => set({ apiVersion: e.target.value })} /></label>
          </div>
          <label className={`${label} mt-3`}>Access token
            <input className={`${field} mt-1`} type="password" autoComplete="off" value={s.accessToken ?? ""} onChange={(e) => set({ accessToken: e.target.value, clearToken: false })}
              placeholder={s.tokenFromEnv ? `Set on the server (LF_WHATSAPP_TOKEN) ${s.tokenHint}` : s.tokenSet ? `Saved ${s.tokenHint} — paste a new one to replace` : "Paste your permanent access token"} disabled={s.tokenFromEnv} />
          </label>
          {s.tokenSet && !s.tokenFromEnv && <button className="mt-1 text-xs font-semibold text-rose-700 hover:underline" onClick={() => set({ clearToken: true, accessToken: "" })}>{s.clearToken ? "Token will be removed when you save" : "Remove saved token"}</button>}
          <p className="mt-3 text-xs text-slate-500">
            In Meta Business: create an app with WhatsApp, add your business phone number, and create a permanent token (System user, permission <code>whatsapp_business_messaging</code>). The token is kept on this computer only and never shown again.
          </p>

          <p className={`${label} mt-4`}>Message type</p>
          <div className="mt-1 grid gap-2 sm:grid-cols-2">
            {([["text", "Plain messages", "Easy to test. Works only for numbers that messaged your business number in the last 24 hours."], ["template", "Approved templates", "Recommended for real use. Reaches any number, any time."]] as const).map(([v, t, d]) => (
              <label key={v} className={`flex cursor-pointer gap-2 rounded-lg border p-2.5 text-sm ${s.mode === v ? "border-slate-900 ring-1 ring-slate-900" : "border-slate-200"}`}>
                <input type="radio" checked={s.mode === v} onChange={() => set({ mode: v })} className="mt-0.5" />
                <span><b>{t}</b><span className="block text-xs text-slate-500">{d}</span></span>
              </label>
            ))}
          </div>
          {s.mode === "template" && (
            <div className="mt-3 space-y-2">
              <p className="text-xs text-slate-500">Create these 3 templates in WhatsApp Manager (category <b>Utility</b>, language code below), wait for approval, then send a test.</p>
              <label className={label}>Language code<input className={`${field} mt-1 w-28`} value={s.language} onChange={(e) => set({ language: e.target.value })} /></label>
              {(["ownerNewOrder", "orderPlaced", "orderUpdate"] as const).map((k) => (
                <div key={k} className="rounded-lg border border-slate-200 p-2.5">
                  <div className="flex items-center gap-2">
                    <input aria-label="Template name" className="min-w-0 flex-1 rounded border border-slate-300 px-2 py-1 font-mono text-xs" value={s.templates[k]} onChange={(e) => set({ templates: { ...s.templates, [k]: e.target.value } })} />
                    <button onClick={() => copy(TEMPLATE_TEXT[k])} className="flex items-center gap-1 text-xs font-semibold text-slate-600 hover:underline"><Copy className="size-3" />Copy text</button>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600">{TEMPLATE_TEXT[k]}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card className="mt-4" pad={false} title={`Message log (${msgs.length})`}
        action={<div className="flex gap-2">
          {unsent.length > 0 && <Button small onClick={() => resend(unsent)} disabled={!!busy || !s.connected}><Send className="size-3.5" />Resend all unsent ({unsent.length})</Button>}
          <Button small onClick={() => load()}><RefreshCw className="size-3.5" />Refresh</Button>
        </div>}>
        {msgs.length ? <MessageTable msgs={msgs} resend={s.connected ? (id) => resend([id]) : undefined} openOrder={go} /> : <Empty title="No messages yet" text="Messages appear here as soon as an order is placed or updated." />}
      </Card>
    </>
  );
}

/** The list of messages; also used on each order's page. */
export function MessageTable({ msgs, resend, openOrder }: { msgs: WaMessage[]; resend?: (id: string) => void; openOrder?: (id: string) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead className="border-b border-slate-100 bg-slate-50/60">
          <tr><th className={th}>When</th><th className={th}>To</th>{openOrder && <th className={th}>Order</th>}<th className={th}>Message</th><th className={th}>Status</th><th className={th} /></tr>
        </thead>
        <tbody>
          {msgs.map((m) => (
            <tr key={m.id} className="border-b border-slate-100 align-top last:border-0">
              <td className={`${td} whitespace-nowrap text-slate-600`}>{when(m.at)}</td>
              <td className={`${td} whitespace-nowrap`}><span className="font-medium">{m.to}</span><span className="block text-xs text-slate-500">{m.role === "owner" ? "Owner" : "Customer"}</span></td>
              {openOrder && <td className={td}>{m.orderId ? <button onClick={() => openOrder(m.orderId!)} className="font-semibold hover:underline">#{m.orderId}</button> : "—"}</td>}
              <td className={`${td} max-w-md`}>
                <button onClick={() => setOpen(open === m.id ? null : m.id)} className="text-left">
                  <span className="font-medium">{EVENT[m.event] ?? m.event}{m.kind === "image" ? " · photo" : m.kind === "template" ? ` · template ${m.template?.name}` : ""}</span>
                  <span className="block whitespace-pre-line text-xs text-slate-600">{open === m.id ? m.body : m.body.split("\n").filter(Boolean).slice(0, 2).join("\n") + (m.body.split("\n").filter(Boolean).length > 2 ? " …" : "")}</span>
                </button>
                {open === m.id && m.imageUrl && <a href={m.imageUrl} target="_blank" rel="noreferrer" className="text-xs text-slate-500 hover:underline">{m.imageUrl}</a>}
                {m.error && <span className="mt-1 block text-xs text-rose-700">{m.error}</span>}
              </td>
              <td className={td}><Badge tone={TONE[m.status]} dot>{WA_STATUS_LABEL[m.status]}</Badge>{m.sentAt && <span className="mt-0.5 block text-xs text-slate-400">{when(m.sentAt)}</span>}</td>
              <td className={td}>{resend && (m.status === "failed" || m.status === "not_connected") && (m.kind !== "image" || m.imageUrl) && <Button small onClick={() => resend(m.id)}>Resend</Button>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** "WhatsApp messages" card on an order's page. */
export function OrderMessages({ orderId, notify }: { orderId: string; notify: (m: string) => void }) {
  const [msgs, setMsgs] = useState<WaMessage[] | null>(null);
  const [connected, setConnected] = useState(false);
  const load = useCallback(async () => {
    const d = await api<{ settings: PublicWhatsApp; messages: WaMessage[] }>(`/api/admin/whatsapp?order=${encodeURIComponent(orderId)}`);
    setMsgs(d.messages); setConnected(d.settings.connected);
  }, [orderId]);
  // Refresh every few seconds so new messages (e.g. after a status change) show up.
  useEffect(() => { load().catch(() => {}); const t = setInterval(() => load().catch(() => {}), 5000); return () => clearInterval(t); }, [load]);
  const resend = async (id: string) => { try { await api("/api/admin/whatsapp/resend", { ids: [id] }); notify("Sent again"); } catch (e) { notify((e as Error).message); } load(); };
  return (
    <Card pad={false} title={<span className="flex items-center gap-2"><MessageCircle className="size-4" />WhatsApp messages</span>}>
      {!msgs ? <p className="p-4 text-sm text-slate-500">Loading…</p> : msgs.length ? <MessageTable msgs={msgs} resend={connected ? resend : undefined} /> : <p className="p-4 text-sm text-slate-500">No messages for this order yet.</p>}
    </Card>
  );
}
