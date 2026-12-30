// ─── Store settings: edit these with the owner's real details ───────────────

export const SHOP = {
  name: "Little Factory",
  tagline: "Toys • Games • Gifts",
  whatsapp: "919535212346", // country code + number, no "+" or spaces
  phoneDisplay: "+91 95352 12346",
  email: "", // add when available
  freeDeliveryAbove: 999,
  deliveryFee: 49,
};

export type Store = {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  // Pincodes the owner confirms they deliver to (used when a customer types a pincode)
  deliveryPincodes: string[];
};

// TODO(owner): replace lat/lng with the exact Google Maps pin of the shop.
// The value below is the approximate centre of Yelahanka New Town.
export const STORES: Store[] = [
  {
    id: "yelahanka",
    name: "Little Factory – Yelahanka New Town",
    address: "Yelahanka New Town, Bengaluru, Karnataka 560064",
    lat: 13.1007,
    lng: 77.5963,
    deliveryPincodes: ["560064", "560063", "560065"],
  },
];

// Delivery areas, express areas and store hours are set in the admin panel (Delivery page).
