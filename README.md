# kids-shopping

Little Factory: an online toy shop with an admin panel (Yelahanka, Bengaluru).

- `frontend/` is the website and the admin panel, built with Next.js. The shop is at `/`, the admin at `/admin`.
- `little_factory_website/`, `little_factory_delivery_version/`, `index.html`, `images/` and the zip files are the earlier static versions, kept for reference.

## Run on your computer

```bash
cd frontend
npm install
npm run dev
```

Then open http://localhost:3000 for the shop and http://localhost:3000/admin for the admin.

Customer, order and admin data is saved in `frontend/.data/`. That folder is never committed.

## Settings (environment variables)

| Name | What it is |
| --- | --- |
| `LF_ADMIN_PASSWORD` | Admin password. If it isn't set, one is generated into `.data/admin-password.txt`. |
| `LF_SESSION_SECRET` | Long random text used to sign login cookies. |
| `LF_OWNER_NUMBERS` | Owner WhatsApp numbers for order alerts, separated by commas. |
| `LF_WHATSAPP_TOKEN` | WhatsApp Business (Meta Cloud API) access token. |
