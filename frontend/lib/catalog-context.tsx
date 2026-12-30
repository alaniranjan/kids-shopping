"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { Product } from "./catalog";
import { DEFAULT_CHARGES, type Charges } from "./pricing";
import { DEFAULT_DELIVERY, type DeliverySettings } from "./delivery";

// Published products, current charges, delivery zones and store hours, loaded on the server in app/layout.tsx.
type Catalog = { products: Product[]; charges: Charges; delivery: DeliverySettings; autoWhatsApp?: boolean };
const CatalogContext = createContext<Catalog>({ products: [], charges: DEFAULT_CHARGES, delivery: DEFAULT_DELIVERY });

export function CatalogProvider({ products, charges, delivery, autoWhatsApp = false, children }: Catalog & { children: ReactNode }) {
  return <CatalogContext.Provider value={{ products, charges, delivery, autoWhatsApp }}>{children}</CatalogContext.Provider>;
}

export const useCatalog = () => useContext(CatalogContext).products;
export const useCharges = () => useContext(CatalogContext).charges;
export const useDelivery = () => useContext(CatalogContext).delivery;
export const useAutoWhatsApp = () => !!useContext(CatalogContext).autoWhatsApp;
