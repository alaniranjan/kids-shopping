# Little Factory – Toy Store Website

Next.js 16 + Tailwind CSS 4 + Lucide icons.

## Run it

```bash
npm run dev     # then open http://localhost:3000
```

## Pages

| Page | URL |
|---|---|
| Home | `/` |
| Product list (filters, sort) | `/products` |
| Product detail | `/products/<slug>` |
| Search | `/search?q=...` |
| Location picker | header "Deliver to" button (popup) |
| My account / order tracking | `/account` |
| Wishlist | `/wishlist` |
| Cart | `/cart` |
| Checkout | `/checkout` |

## Things to change before going live

- `lib/config.ts`: exact store map pin (lat/lng), delivery pincodes, WhatsApp number, delivery fee, free-delivery amount.
- `data/products.json`: these are **500 sample products**. Replace with the real stock list.
  Re-create samples with `node scripts/generate-products.mjs 500`.
- Real product photos: put them in `public/products/` and set `"image": "/products/<file>.jpg"` on the product.

## How delivery works

- Customer taps **Detect my location** → distance to the nearest store is calculated.
  Within 5 km → home delivery. Otherwise → store pickup.
- Or customer types a pincode → checked against the store's delivery pincode list.
- Location only works on `https://` websites (and on `localhost` while testing).

## How orders work (for now)

Checkout sends the full order to the store's WhatsApp (items, total, address, distance, map link).
The cart, wishlist, address and orders are saved in the customer's browser.
Online payment, stock management and live order tracking need a backend + payment provider (later step).
