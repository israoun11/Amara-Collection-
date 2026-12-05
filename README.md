# AMARA — Luxury Womenswear E-commerce Platform

React + TypeScript storefront and admin dashboard, Express + TypeScript REST API, MongoDB (Mongoose), Cloudinary image management, optional Stripe Checkout (test mode first).

> **Status of this codebase:** it was generated without installing dependencies or running anything. Nothing here has been executed yet. Follow "First run" below; if `npm run typecheck`, `npm test` or `npm run build` report errors, fix them before deploying.

## Structure

```
amara/
├── client/   React 18, Vite, Tailwind, React Router, TanStack Query, React Hook Form + Zod, Framer Motion
├── server/   Express, Mongoose, Zod, JWT (httpOnly cookie), Cloudinary, Stripe (optional)
└── package.json   npm workspaces (run everything from the repo root)
```

Key design decisions
- **Images:** every slot is empty until uploaded in `/admin`. `SafeImage` shows a designed placeholder (same aspect ratio) for empty or failed images, so there are never broken-image icons or layout shifts. Uploads go through the server to Cloudinary; the secret never reaches the browser. Media is referenced by id, and images in use cannot be deleted.
- **Money** is stored as integers in minor units (currency code and decimals are set in Admin → Settings; default EUR/2, use TND/3 for Tunisian dinar).
- **Auth:** JWT in an httpOnly cookie, bcrypt hashes, role-based authorization enforced on the server for every `/api/admin/*` request, CSRF header check (`X-Requested-With: amara`), rate limiting, Helmet, strict CORS, Mongo-operator sanitisation, Zod validation on all inputs.
- **Orders:** prices are recomputed on the server, stock is reserved atomically per variant (rolled back on failure, restored on cancellation), guests can check out and track orders by order number + email.
- **Payments:** "Pay on delivery" works with no provider (toggle in Settings). Card payments appear only when `PAYMENT_PROVIDER=stripe` and keys are set; they use Stripe-hosted Checkout (no card data touches your servers) and a signed webhook marks orders paid.
- **Homepage content:** hero (desktop + mobile images), New Collection, Shop by Category (driven by Categories flagged "show on homepage"), Campaign, The House, footer: all editable in Admin → Homepage. Campaign content lives inside the homepage document.

## Prerequisites

Node.js 18.18+ (20 or 22 recommended), npm 9+, a MongoDB database (Atlas free tier or local), a Cloudinary account.

## First run

```bash
# 1. install (from the repo root)
npm install

# 2. configure the server
cp server/.env.example server/.env      # then edit server/.env (see below)

# 3. configure the client (defaults work for local development)
cp client/.env.example client/.env

# 4. create settings, homepage content and the 5 categories (no images, no products)
npm run seed:defaults

# 5. create your administrator (uses ADMIN_EMAIL / ADMIN_PASSWORD from server/.env)
npm run seed:admin

# 6. run the API (http://localhost:5000) and the storefront (http://localhost:5173)
npm run dev:server        # terminal 1
npm run dev:client        # terminal 2
```

Open http://localhost:5173/login, sign in with the admin account, you are redirected to `/admin`.

Optional, development only: `npm run seed:demo` adds 7 clearly flagged demo products (no images). Remove them with `npm run seed:demo:clean -w server`.

## Environment variables

`server/.env` (see `server/.env.example`)

| Variable | Purpose |
|---|---|
| `MONGODB_URI` | MongoDB connection string |
| `JWT_SECRET` | 32+ random characters. Generate: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `CLIENT_URL` | Allowed frontend origin(s), comma separated. The first one is used for Stripe redirect URLs |
| `COOKIE_SAMESITE` | `lax` locally; `none` when frontend and API are on different domains (HTTPS required) |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CLOUDINARY_FOLDER` | Image storage |
| `PAYMENT_PROVIDER` | `none` or `stripe` |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Only for card payments (use test keys first) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_FIRST_NAME` | Used by `npm run seed:admin` (password 10+ characters) |

`client/.env`: `VITE_API_URL` (`/api` in development, full API URL in production), `DEV_API_TARGET` (dev proxy target).

## Cloudinary setup

1. Create an account at cloudinary.com, open **Dashboard**, copy *Cloud name*, *API key*, *API secret*.
2. Put them in `server/.env`, restart the server.
3. In `/admin/media`, upload images. Assign them to products, categories and homepage slots from those screens. Alt text is editable per slot and per image.

Without credentials the admin shows a clear message and uploads are disabled; the storefront keeps working with placeholders.

## Stripe (optional, test mode)

1. Set `PAYMENT_PROVIDER=stripe`, `STRIPE_SECRET_KEY=sk_test_...`.
2. Webhook: add an endpoint `https://<api-host>/api/payments/stripe/webhook` for events `checkout.session.completed` and `checkout.session.expired`; copy its signing secret into `STRIPE_WEBHOOK_SECRET`. Locally: `stripe listen --forward-to localhost:5000/api/payments/stripe/webhook`.
3. Amounts are sent in the currency's minor units. Check Stripe's supported currencies and decimal rules for your currency before going live.

## Scripts (run from the repo root)

| Command | What it does |
|---|---|
| `npm run dev:server` / `npm run dev:client` | Development servers |
| `npm run typecheck` | Strict TypeScript for both packages |
| `npm run lint` | ESLint for both packages |
| `npm test` | Server tests (Vitest + Supertest + in-memory MongoDB) and client tests (Vitest + Testing Library) |
| `npm run build` | Production builds (`server/dist`, `client/dist`) |
| `npm run seed:defaults` / `seed:admin` / `seed:demo` | Seeding |

The first server test run downloads a MongoDB binary for `mongodb-memory-server` (needs internet once).

## Deployment

Recommended: **Vercel** (client), **Render** (API), **MongoDB Atlas** (database), **Cloudinary** (images).

1. **Atlas:** create a cluster, a database user, and allow Render's outbound IPs (or 0.0.0.0/0 for a start). Copy the connection string.
2. **Render (Web Service):** root directory `server`, build `npm install && npm run build`, start `npm start`. Set all server variables. For a frontend on a different domain use `COOKIE_SAMESITE=none` and `CLIENT_URL=https://your-store.vercel.app`. Run `npm run seed:defaults` and `npm run seed:admin` once from the Render shell (with the production variables).
3. **Vercel:** root directory `client`, framework Vite, build `npm run build`, output `dist`. Set `VITE_API_URL=https://<your-render-service>.onrender.com/api`. `client/vercel.json` rewrites all paths to `index.html`, so nested routes work on direct navigation.
4. **Cookies note:** some browsers block third-party cookies. The most robust setup is serving the API under the same site (for example `api.yourdomain.com` and `www.yourdomain.com`, both on your own domain). Then `COOKIE_SAMESITE=lax` works.
5. Add the Stripe webhook (if used) and set `CLIENT_URL` to the final domain.

## API overview

Public: `GET /api/home`, `/api/settings/public`, `/api/categories`, `/api/categories/:slug`, `/api/products` (query: `category, sizes, colors, minPrice, maxPrice, availability, sort=featured|newest|price_asc|price_desc, page, limit, q, ids`), `/api/products/:slug`; `POST /api/cart/validate`, `/api/newsletter`, `/api/orders`, `/api/orders/track`; `GET /api/orders/lookup`.

Authenticated: `/api/auth/{register,login,logout,me,password,addresses}`, `/api/cart`, `/api/wishlist`, `/api/orders/mine`.

Admin (administrator role): `/api/admin/{dashboard,products,categories,media,home,settings,orders,customers}`.

All state-changing requests must send `X-Requested-With: amara` (the client does this automatically). Errors are JSON: `{ "message": "...", "details": ... }`.

## Notes and limits

- Policy pages, size guide, contact details and shipping methods start empty/neutral: nothing about a real business is invented. Fill them in Admin → Settings.
- There is no transactional email. Customers see order confirmation on screen and can track by order number + email.
- Pay on delivery orders stay "unpaid" until you mark them paid in Admin → Orders.
- Product colors are not linked to specific photographs (one gallery per product).
- `Campaign` is stored with the homepage content, not as a separate collection.
