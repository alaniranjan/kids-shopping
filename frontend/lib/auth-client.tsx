"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { Address } from "./store";
import type { ReturnRequest } from "./returns";

export type OrderStatus = "placed" | "confirmed" | "packed" | "ready" | "completed" | "cancelled";
export type PaymentStatus = "pending" | "paid" | "refunded";

export type Customer = { id: string; name: string; phone: string; email: string; address: Address | null; createdAt: string };

export type ServerOrder = {
  id: string;
  createdAt: string;
  items: { id: string; name: string; qty: number; price: number; emoji: string; image?: string }[];
  subtotal: number;
  deliveryFee: number;
  surcharge?: number;
  surchargeLabel?: string;
  total: number;
  mode: "delivery" | "pickup";
  speed?: "standard" | "express";
  zoneName?: string;
  lat?: number;
  lng?: number;
  slot: string;
  payment: string;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  address: Address;
  storeName: string;
  distanceKm?: number;
  mapLink?: string;
  history: { at: string; status: string; by: string; note?: string }[];
  formerId?: string;
  cancelReason?: string;
  cancelledBy?: "customer" | "admin";
  returns?: ReturnRequest[];
};

type Ctx = {
  customer: Customer | null;
  orders: ServerOrder[];
  ready: boolean;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<Ctx | null>(null);

export async function api<T>(url: string, body?: unknown, method = body === undefined ? "GET" : "POST"): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong. Please try again.");
  return data as T;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [orders, setOrders] = useState<ServerOrder[]>([]);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const d = await api<{ customer: Customer | null; orders: ServerOrder[] }>("/api/auth/me");
      setCustomer(d.customer);
      setOrders(d.orders);
    } catch {
      setCustomer(null);
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const logout = useCallback(async () => {
    await api("/api/auth/logout", {});
    setCustomer(null);
    setOrders([]);
  }, []);

  return <AuthContext.Provider value={{ customer, orders, ready, refresh, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
