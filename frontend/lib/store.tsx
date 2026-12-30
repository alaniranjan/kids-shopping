"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { checkSpot, type DeliveryCheck } from "./geo";
import { findById, type Product } from "./catalog";
import { useCatalog, useCharges, useDelivery } from "./catalog-context";
import { priceOrder } from "./pricing";

export type CartLine = { id: string; qty: number };
export type Address = { name: string; phone: string; line: string; landmark: string; pincode: string; lat?: number; lng?: number };
export type Order = {
  id: string;
  createdAt: string;
  items: { id: string; name: string; qty: number; price: number; emoji: string }[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  mode: "delivery" | "pickup";
  slot: string;
  payment: string;
  address: Address;
  storeName: string;
  distanceKm?: number;
  mapLink?: string;
};

type State = {
  cart: CartLine[];
  wishlist: string[];
  location: DeliveryCheck | null;
  orders: Order[];
  address: Address | null;
};

const EMPTY: State = { cart: [], wishlist: [], location: null, orders: [], address: null };
const KEY = "little-factory-v1";

type Ctx = State & {
  ready: boolean;
  cartCount: number;
  cartItems: (CartLine & { product: Product })[];
  subtotal: number;
  deliveryFee: number;
  addToCart: (id: string, qty?: number) => void;
  setQty: (id: string, qty: number) => void;
  removeFromCart: (id: string) => void;
  clearCart: () => void;
  toggleWishlist: (id: string) => void;
  inWishlist: (id: string) => boolean;
  setLocation: (l: DeliveryCheck | null) => void;
  saveAddress: (a: Address) => void;
  addOrder: (o: Order) => void;
  locationOpen: boolean;
  openLocation: (open: boolean) => void;
  toast: string | null;
  notify: (msg: string) => void;
};

const StoreContext = createContext<Ctx | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const products = useCatalog();
  const charges = useCharges();
  const delivery = useDelivery();
  const [state, setState] = useState<State>(EMPTY);
  const [ready, setReady] = useState(false);
  const [locationOpen, openLocation] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved) setState({ ...EMPTY, ...JSON.parse(saved) });
    } catch {}
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) localStorage.setItem(KEY, JSON.stringify(state));
  }, [state, ready]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  const value = useMemo<Ctx>(() => {
    const cartItems = state.cart
      .map((l) => ({ ...l, product: findById(products, l.id)! }))
      .filter((l) => l.product);
    const subtotal = cartItems.reduce((s, l) => s + l.product.price * l.qty, 0);
    const { deliveryFee } = priceOrder(subtotal, "delivery", charges);
    const update = (fn: (s: State) => State) => setState((s) => fn(s));

    // Re-check the saved spot against today's zones (the admin may have redrawn them).
    // Old saved checks without a map spot (pincode only) are dropped so the customer picks a spot.
    const l = state.location;
    const location = l && typeof l.lat === "number" && typeof l.lng === "number" ? checkSpot(l.lat, l.lng, l.label, l.method, delivery) : null;

    return {
      ...state,
      location,
      ready,
      cartItems,
      subtotal,
      deliveryFee,
      cartCount: state.cart.reduce((s, l) => s + l.qty, 0),
      addToCart: (id, qty = 1) => {
        update((s) => {
          const found = s.cart.find((l) => l.id === id);
          const cart = found
            ? s.cart.map((l) => (l.id === id ? { ...l, qty: Math.min(10, l.qty + qty) } : l))
            : [...s.cart, { id, qty }];
          return { ...s, cart };
        });
        setToast("Added to cart");
      },
      setQty: (id, qty) =>
        update((s) => ({ ...s, cart: s.cart.map((l) => (l.id === id ? { ...l, qty: Math.max(1, Math.min(10, qty)) } : l)) })),
      removeFromCart: (id) => update((s) => ({ ...s, cart: s.cart.filter((l) => l.id !== id) })),
      clearCart: () => update((s) => ({ ...s, cart: [] })),
      toggleWishlist: (id) => {
        const has = state.wishlist.includes(id);
        update((s) => ({ ...s, wishlist: has ? s.wishlist.filter((w) => w !== id) : [...s.wishlist, id] }));
        setToast(has ? "Removed from wishlist" : "Saved to wishlist");
      },
      inWishlist: (id) => state.wishlist.includes(id),
      setLocation: (location) => update((s) => ({ ...s, location })),
      saveAddress: (address) => update((s) => ({ ...s, address })),
      addOrder: (o) => update((s) => ({ ...s, orders: [o, ...s.orders], cart: [] })),
      locationOpen,
      openLocation,
      toast,
      notify: setToast,
    };
  }, [state, ready, locationOpen, toast, products, charges, delivery]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
