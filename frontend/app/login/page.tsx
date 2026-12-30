"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { CircleAlert } from "lucide-react";
import { api, useAuth } from "@/lib/auth-client";

const input = "w-full rounded-xl border-2 border-slate-200 px-4 py-2.5 outline-none focus:border-ocean";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next")?.startsWith("/") ? params.get("next")! : "/account";
  const { customer, ready, refresh } = useAuth();
  const [tab, setTab] = useState<"login" | "register">("login");
  const [form, setForm] = useState({ name: "", phone: "", email: "", password: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (ready && customer) router.replace(next); }, [ready, customer, next, router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await api(tab === "login" ? "/api/auth/login" : "/api/auth/register", form);
      await refresh();
      router.replace(next);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="mx-auto max-w-md px-4 py-10">
      <div className="rounded-3xl bg-white p-6 shadow-sm">
        <div className="mb-6 grid grid-cols-2 rounded-full bg-slate-100 p-1 text-sm font-extrabold">
          {(["login", "register"] as const).map((t) => (
            <button key={t} type="button" onClick={() => { setTab(t); setError(null); }} className={`rounded-full py-2 ${tab === t ? "bg-white shadow" : "text-slate-500"}`}>
              {t === "login" ? "Log in" : "Create account"}
            </button>
          ))}
        </div>
        <h1 className="font-display text-2xl font-semibold">{tab === "login" ? "Welcome back!" : "Join Little Factory"}</h1>
        <p className="mt-1 text-sm text-slate-500">{tab === "login" ? "Log in with your mobile number." : "Save your details and track your orders."}</p>
        <form onSubmit={submit} className="mt-5 space-y-3">
          {tab === "register" && <input className={input} placeholder="Full name *" value={form.name} onChange={set("name")} autoComplete="name" required />}
          <input className={input} placeholder="Mobile number *" inputMode="tel" value={form.phone} onChange={set("phone")} autoComplete="tel" required />
          {tab === "register" && <input className={input} type="email" placeholder="Email (optional)" value={form.email} onChange={set("email")} autoComplete="email" />}
          <input className={input} type="password" placeholder={tab === "register" ? "Password (at least 6 characters) *" : "Password *"} value={form.password} onChange={set("password")} autoComplete={tab === "login" ? "current-password" : "new-password"} required />
          {error && <p className="flex gap-2 rounded-xl bg-rose-50 p-3 text-sm font-semibold text-coral"><CircleAlert className="size-4 shrink-0" />{error}</p>}
          <button disabled={busy} className="w-full rounded-full bg-ocean py-3 font-extrabold text-white hover:brightness-110 disabled:opacity-60">
            {busy ? "Please wait…" : tab === "login" ? "Log in" : "Create account"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return <Suspense fallback={null}><LoginForm /></Suspense>;
}
