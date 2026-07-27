# IRONHAUS — Gym Landing Page + Owner Admin Portal

A full-stack gym site: public customer landing page (`/`) and a PIN-protected
owner dashboard (`/admin`). Backend is Express with a persistent JSON-file
database (`data/db.json`) — pricing changes and lead submissions sync live
between both pages (the pages poll the API every 5 seconds).

## Run locally

```bash
cd gym-site
npm install
npm start
```

Then open:

- **Customer page:** http://localhost:3000
- **Admin portal:** http://localhost:3000/admin — default PIN: `1234`

## Configuration

| Setting | Where | Default |
|---|---|---|
| Admin PIN | env var `ADMIN_PIN` | `1234` |
| Port | env var `PORT` | `3000` |
| Gym WhatsApp number | `WHATSAPP_NUMBER` const at the bottom of `public/index.html` | `60123456789` |

Example (PowerShell): `$env:ADMIN_PIN = "9876"; npm start`

## How it works

- `server.js` — Express server + API. Data persists to `data/db.json`
  (auto-created on first run with defaults: base RM100, promo RM80, promo OFF).
- `public/index.html` — landing page. Fetches `/api/pricing` on load and every
  5s, so toggling the promo in the admin portal updates the price card live
  (crossed-out base price + PROMOTION badge when promo is ON). The lead form
  POSTs to `/api/leads` and shows a confirmation toast.
- `public/admin.html` — PIN gate (verified server-side via `/api/login`;
  admin API calls require the `x-admin-pin` header). Pricing manager
  (base/promo price, ON/OFF toggle, optional promo name + "runs until" date
  shown on the customer page) + live-refreshing leads table with status
  dropdowns, per-lead "Chat on WhatsApp" buttons, and two-step delete
  (first click asks "Sure? Click to confirm", auto-cancels after 4s).

## API

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/api/pricing` | public | Current pricing state |
| POST | `/api/leads` | public | Submit a lead |
| POST | `/api/login` | public | Verify admin PIN |
| PUT | `/api/pricing` | PIN | Update pricing |
| GET | `/api/leads` | PIN | List leads |
| PATCH | `/api/leads/:id` | PIN | Update lead status |
| DELETE | `/api/leads/:id` | PIN | Delete a lead |

## Deploy

Any Node host works (Render, Railway, Fly.io, a VPS):

1. Push this folder to a Git repo.
2. Create a Node web service; build command `npm install`, start command `npm start`.
3. Set env vars `ADMIN_PIN` (pick a strong one!) and optionally `PORT`.
4. Note: on hosts with ephemeral filesystems (Render free tier, etc.) the JSON
   file resets on redeploy — attach a persistent disk, or swap the `loadDb`/`saveDb`
   functions in `server.js` for Supabase/Firebase if you need durable cloud storage.
