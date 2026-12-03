# Gearoom – Find the part that fits your ride

A full-stack e-commerce app for car parts. Pick your vehicle once, and Gearoom shows which brakes, batteries, tyres and more actually fit it.

> Gearoom is a fictional store built as a portfolio project. Nothing is shipped, and payments run in Razorpay **test mode** only.

## Features

**For shoppers**
- **Fitment and My Garage:** choose make, model and year; products show whether they fit your vehicle
- Product catalog with search, filters, sorting, reviews and ratings, and related products
- Cart, address book and checkout with **Razorpay** (test mode) and a payment webhook
- **Coupons** (percentage or flat, with minimum order, caps, expiry and usage limits)
- Wishlist, order tracking, cancellation, and returns within 7 days of delivery
- **PDF invoices**, plus order and password-reset emails
- Account page: profile, change password, saved addresses

**For admins**
- Dashboard with sales charts and key numbers
- Manage products (with **Cloudinary** image upload), categories, brands, vehicles and fitment
- Order management: packed → shipped → delivered, return approval with refund
- Coupons, customers and review moderation

**Engineering**
- JWT authentication with bcrypt password hashing; the server decides who is an admin
- Parameterized SQL everywhere; prices, shipping and discounts are always computed on the server
- Stock is decremented and restored in database transactions; payment confirmation is idempotent
- Rate limiting on login routes, Helmet security headers, and strict CORS
- Automated tests (Node's built-in test runner + Supertest) covering pricing, checkout, the order lifecycle, coupons, access control and the admin API

## Tech stack

| Area | Technology |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS 4, React Router, Axios, Recharts |
| Backend | Node.js, Express 5 (ES modules) |
| Database | PostgreSQL (Supabase) |
| Auth | JWT, bcrypt |
| Payments | Razorpay (test mode) |
| Images | Cloudinary |
| Email | Nodemailer (SMTP) |
| Invoices | PDFKit |
| Hosting | Render (static site + web service), Supabase, Cloudinary |

## Demo accounts

| Role | Email | Password |
|---|---|---|
| Admin | admin@demo.com | Admin@123 |
| Customer | demo@user.com | Demo@123 |

**Test payment (Razorpay test mode):** use card `4111 1111 1111 1111`, any future expiry date and any CVV. See [Razorpay's test card list](https://razorpay.com/docs/payments/payments/test-card-details/) for other options.

**Coupons to try:** `WELCOME10` (10% off, minimum ₹999, up to ₹500) and `FLAT200` (₹200 off, minimum ₹1999).

## Run it locally

You need Node.js 20+ and a PostgreSQL database (a free Supabase project works).

### 1. Backend
```bash
cd server
cp .env.example .env     # then fill it in (see the table below)
npm install
npm run db:reset         # creates the tables and loads demo data
npm run dev              # http://localhost:5000  (check /api/health)
```

> ⚠️ `npm run db:reset` and `npm run db:schema` **delete all data** in the database they point to. Use them only on a database you are happy to wipe.

### 2. Frontend
```bash
cd client
cp .env.example .env     # VITE_API_URL=http://localhost:5000
npm install
npm run dev              # http://localhost:5173
```

### Environment variables (`server/.env`)

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string (Supabase: use the **Session pooler** URL) |
| `DB_SSL` | `true` for Supabase, `false` for a local database |
| `JWT_SECRET` | A long random string |
| `CLIENT_URL` | Frontend address allowed by CORS (comma-separated for several) |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Razorpay **test** keys. Leave empty in development to use the built-in demo payment |
| `RAZORPAY_WEBHOOK_SECRET` | Secret you choose, also entered in the Razorpay webhook settings |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Product image upload (optional: without them, admins paste image links) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Email (optional: without them, emails are printed in the server console) |

### Tests
```bash
cd server
npm test
```
The tests wipe and refill their database, so they need **their own empty database**. Set `TEST_DATABASE_URL` (and `TEST_DB_SSL`) in `server/.env` to a database that is not your real one.

## Deployment

- **Database:** Supabase (PostgreSQL, Session pooler connection)
- **API:** Render Web Service, root directory `server`, start command `npm start`
- **Website:** Render Static Site, root directory `client`, build `npm run build`, publish directory `dist`, with a rewrite rule `/*` → `/index.html`
- **Images:** Cloudinary
- **Payments:** the Razorpay webhook points to `https://YOUR-API.onrender.com/api/webhooks/razorpay`

Notes for the live demo:
- Email is switched off on the live site, so no emails (including password reset) are sent.
- Render's free plan blocks the usual SMTP ports. To enable email there, use an SMTP provider on another port or an email API.

## Project structure

```
client/                React (Vite) + Tailwind
  src/pages/             store, auth and admin pages
  src/components/        shared UI (navbar, footer, product cards, image uploader, ...)
  src/context/           auth, cart, wishlist and garage state
server/                Express API
  src/controllers/       request handlers
  src/routes/            public, shop (login needed), admin and auth routes
  src/services/          orders, coupons, invoices, email
  src/middleware/        auth, error handling
  db/                    schema.sql and seed.js
  tests/                 automated tests
```

## Database

18 tables, including users, addresses, categories, brands, products, product images, vehicles and fitment, carts, orders and order items, payments, reviews, wishlists, coupons and password resets. The full schema is in [`server/db/schema.sql`](server/db/schema.sql).

![ER diagram](docs/er-diagram.png)

## Architecture

![Architecture](docs/architecture.png)

