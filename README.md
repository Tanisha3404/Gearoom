# Gearoom – Find the part that fits your ride

Full-stack auto-parts e-commerce app (React + Express + PostgreSQL/Supabase).
Gearoom is a fictional demo store built for learning purposes.

> Status: **Phase 0 complete** (database, API skeleton, frontend skeleton). Full docs/report come at the end of the project.

## Setup

### 1. Database (Supabase)
1. Create a free project at supabase.com, copy the connection string (Project Settings → Database).
2. Put it in `server/.env` (copy from `server/.env.example`).

### 2. Backend
```bash
cd server
cp .env.example .env      # then edit DATABASE_URL and JWT_SECRET
npm install
npm run db:reset          # creates all tables + seeds demo data
npm run dev               # http://localhost:5000  (check /api/health)
```

### 3. Frontend
```bash
cd client
cp .env.example .env
npm install
npm run dev               # http://localhost:5173
```
The home page shows a "Setup check" line confirming the frontend can reach the API and database.

## Demo accounts (after seeding)
| Role | Email | Password |
|---|---|---|
| Admin | admin@demo.com | Admin@123 |
| Customer | demo@user.com | Demo@123 |

## Structure
```
client/   React (Vite) + Tailwind: layouts, routes, pages (store, auth, admin)
server/   Express API: config, middleware, routes + db/ (schema.sql, seed.js)
```
