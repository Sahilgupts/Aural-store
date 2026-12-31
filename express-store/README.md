# Aural Store — Express.js

An Express marketplace with product photos, INR prices, search, categories, shopping bag, registration, sign-in, checkout and order history.

## Local startup

Install Node.js 22.13 or newer. In this folder run:

```powershell
npm ci
npm start
```

Open http://localhost:8000. Local development uses a SQLite database created automatically as store.sqlite3.

## Render

Push this folder to your Git repository. Create a **Node** Web Service with **Root Directory** set to `express-store` if this folder is inside the Django repository.

* Build command: `npm ci`
* Start command: `npm start`
* Environment variables: `DATABASE_URL` (Render Postgres internal URL) and `SESSION_SECRET` (a generated random value). An existing `DJANGO_SECRET_KEY` is also accepted for session signing.

The app creates its tables and inserts sample products on startup. Existing Django users and orders are stored in different tables and are not automatically migrated. Use a separate PostgreSQL database for this version if you want to retain the Django data unchanged.

Checkout records orders without taking payments. Photos and their attribution are included in static/shop.

## Test

```powershell
node test-smoke.js
```
