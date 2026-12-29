# GST Invoice App

A web app for a Maharashtra shop owner to create GST invoices, view balances, and record full or partial payments.

**Stack:** React (Vite) + Node.js (Express, MVC architecture) + MySQL

## Folder Structure

```text
GST_Invoice/
├── frontend/                   # React + Vite UI
│   ├── src/
│   │   ├── api.js              # API client (supports VITE_API_URL)
│   │   ├── main.jsx            # Hash router & layout
│   │   ├── InvoiceList.jsx     # Invoice list & total due
│   │   ├── NewInvoice.jsx      # Create invoice form
│   │   ├── InvoiceDetail.jsx   # Tax breakdown & payment recording
│   │   └── styles.css          # Bill-book theme
│   ├── .env.example
│   ├── vercel.json
│   └── package.json
├── backend/                    # Express REST API (MVC architecture)
│   ├── database/
│   │   └── schema.sql          # Standalone MySQL schema
│   ├── src/
│   │   ├── config/
│   │   │   ├── env.js          # Environment config
│   │   │   └── database.js     # MySQL pool & auto schema init
│   │   ├── models/
│   │   │   └── invoiceModel.js # MySQL queries, transactions & row locks
│   │   ├── views/
│   │   │   └── invoiceView.js  # JSON response presenter & derived fields
│   │   ├── controllers/
│   │   │   └── invoiceController.js # HTTP request handlers
│   │   ├── routes/
│   │   │   └── invoiceRoutes.js # Express routes
│   │   ├── middleware/
│   │   │   └── errorHandler.js # Error & 404 handlers
│   │   ├── utils/
│   │   │   ├── money.js        # Exact paise math & half-up GST rounding
│   │   │   └── validation.js   # Server-side input validation
│   │   ├── app.js              # Express app factory
│   │   └── index.js            # Entry point
│   ├── test/
│   │   ├── invoice.test.js     # Tax, rounding, payment & validation tests
│   │   └── mysql.integration.test.js # Optional live MySQL e2e test
│   ├── .env.example
│   └── package.json
├── docker-compose.yml          # Optional local MySQL 8.4 container
└── render.yaml                 # Render blueprint for backend deployment
```

## Run Locally on a New Computer

### Prerequisites
- **Node.js 20.12+** (tested on Node 22)
- **MySQL 8.0+** (or MySQL 9.x), OR Docker Desktop

### 1. Start MySQL
- **Option A (Local MySQL):** Make sure your MySQL Server service is running on port `3306`.
- **Option B (Docker):** Run `docker compose up -d` from the repository root.

### 2. Configure and run the backend
```bash
cd backend
cp .env.example .env    # On Windows PowerShell: Copy-Item .env.example .env
# Edit .env and set DB_PASSWORD (and DB_USER/DB_HOST/DB_NAME if different)
npm install
npm start               # Runs on http://localhost:4000
```
On startup, the backend automatically creates the `gst_invoices` database (when not using `DATABASE_URL`) and the `invoices`, `items`, and `payments` tables if they don't exist.

### 3. Configure and run the frontend
In a second terminal:
```bash
cd frontend
npm install
npm run dev             # Open http://localhost:5173
```
In development, Vite proxies `/api` requests to `http://localhost:4000`, so `frontend/.env` is not needed locally.

## Run Tests

```bash
cd backend
npm test
```
This covers:
- Half-paisa rounding up (`67.365 -> 67.37`)
- All allowed GST rates (`0%`, `5%`, `18%`, `40%`)
- The exact assignment example (Maharashtra `₹1,324.24` vs Karnataka `₹1,324.23`)
- Payment lifecycle (`Unpaid` → `Partially paid` with `₹1,000.00` → rejects `₹324.25`, `0`, negative → `Paid` with `₹324.24`)
- Server-side validation (empty items, negative qty, zero price, invalid rate/date, missing customer)

To also run the integration test against a live MySQL server (creates `gst_invoices_test`):
```bash
cd backend
# PowerShell:
$env:RUN_MYSQL_TESTS="true"; npm test
# macOS/Linux:
RUN_MYSQL_TESTS=true npm test
```

## Free Deployment Guide

1. **MySQL Database (Free Tier)**
   Create a free MySQL database on **Aiven** (MySQL free tier) or **TiDB Cloud Serverless** (MySQL-compatible). Copy the connection string (`mysql://user:pass@host:port/dbname`).
2. **Backend (Render)**
   - Push this repo to GitHub.
   - On Render, create a new **Web Service** pointing to the `backend` folder (or use `render.yaml`).
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Health Check Path: `/api/health`
   - Environment variables:
     - `DATABASE_URL` = your cloud MySQL connection URL
     - `DB_SSL` = `true`
     - `CORS_ORIGIN` = your deployed frontend URL (e.g. `https://your-app.vercel.app`)
3. **Frontend (Vercel)**
   - Import the GitHub repo on Vercel and set **Root Directory** to `frontend`.
   - Add environment variable `VITE_API_URL` = your Render backend URL (no trailing slash).
   - Deploy! (SPA rewrites are configured in `frontend/vercel.json`.)

## Key Design Decisions
- **MVC architecture** in `backend/src/` separates MySQL persistence (`models`), JSON formatting/derived fields (`views`), request handling (`controllers`), and route wiring (`routes`).
- **Exact integer arithmetic:** Money is stored as integer paise (`BIGINT UNSIGNED`) and quantity in thousandths (`INT UNSIGNED`), with `BigInt` half-up rounding per item so there are zero floating-point errors.
- **Derived totals & status:** Totals, balance, and payment status are computed on the server from items and payments on every read, so they can never go out of sync.
- **Concurrency safety:** Recording a payment locks the invoice row (`SELECT ... FOR UPDATE`) inside a MySQL transaction so two simultaneous payments cannot overpay an invoice.
- **Server-side validation only relied on:** All checks live in the backend; invalid inputs return clear `400` JSON errors displayed in the UI.

## Not Done
- No edit or delete for invoices and payments.
- No search, filtering, or pagination on the invoice list.
- No printable/PDF invoice download.
