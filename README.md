# GST Invoice App

A web app for a Maharashtra shop owner to create GST invoices, view balances, and record full or partial payments.

**Stack:** React (Vite) + Node.js (Express, MVC architecture) + MySQL

## Live Deployment

- **Frontend (Vercel):** https://gst-invoice-rosy.vercel.app/
- **Backend API (Render):** https://gst-invoice-1.onrender.com
- **API Health Check:** https://gst-invoice-1.onrender.com/api/health
- **Database:** TiDB Cloud Starter (MySQL-compatible, TLS enabled)

> **Note:** The backend runs on Render's free tier, so if it has been idle for a while the first request may take ~30–50 seconds to wake up.

## Features

- Create GST invoices with mandatory customer name, state selection, invoice date, and at least one item (`description`, `quantity`, `unit price`, and explicit GST rate: `0%`, `5%`, `18%`, or `40%`).
- Server-side tax and total calculation in integer paise with half-up rounding per item:
  - **Maharashtra (intra-state):** `CGST` + `SGST` (`IGST` shown as `–`).
  - **Other states (inter-state):** `IGST` (`CGST` and `SGST` shown as `–`).
- Strictly sequential invoice numbering (`INV-0001`, `INV-0002`, …) via an atomic `invoice_counter` table, including on TiDB Cloud.
- Full and partial payment recording with automatic status (`Unpaid`, `Partially paid`, `Paid`) and overpayment rejection.
- Client-side and server-side validation with clear inline error messages.
- Consistent boxed invoice tables with `Sr. No.` numbering and responsive mobile layouts.
- Configurable header business details (`name`, `email`, `gstin`) in `frontend/src/shopInfo.js`.

## API Endpoints

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/health` | Health and database connectivity check |
| `GET` | `/api/invoices` | List all invoices with computed totals, paid, balance, and status |
| `GET` | `/api/invoices/:id` | Fetch a single invoice with items and payments |
| `POST` | `/api/invoices` | Validate input, compute taxes server-side, and create an invoice |
| `POST` | `/api/invoices/:id/payments` | Record a payment (rejects `<= 0` or payments exceeding balance) |
| `DELETE` | `/api/invoices/:id` | Delete an invoice and its cascaded items/payments (API only) |

## Install and Run on a New Computer

Everything runs locally for **free** using Node.js and MySQL (or Docker Desktop). Environment templates are provided in `backend/.env.example` and `frontend/.env.example` — no secrets are committed.

### Prerequisites
- **Node.js 20.12+** (tested on Node 22)
- **MySQL 8.0+** (or MySQL 9.x), or **Docker Desktop**

### 1. Start MySQL
- **Local MySQL:** Ensure your MySQL Server service is running on port `3306`.
- **Docker:** Run `docker compose up -d` from the repository root.

### 2. Configure and run the backend
```bash
cd backend
cp .env.example .env    # Windows PowerShell: Copy-Item .env.example .env
```
Edit `backend/.env` and fill in your database settings (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, or set `DATABASE_URL` and `DB_SSL=true` for a cloud MySQL database).

```bash
npm install
npm start               # Runs on http://localhost:4000
```
On startup, the backend automatically creates the `gst_invoices` database (when not using `DATABASE_URL`) and the `invoice_counter`, `invoices`, `items`, and `payments` tables if they do not exist.

### 3. Run the frontend
In a second terminal:
```bash
cd frontend
npm install
npm run dev             # Open http://localhost:5173
```
In development, Vite proxies `/api` requests to `http://localhost:4000`, so `frontend/.env` is not needed locally. For a deployed frontend, copy `frontend/.env.example` to `frontend/.env` and set `VITE_API_URL` to your backend URL.

## Run Tests

```bash
cd backend
npm test
```

The automated test suite (`backend/test/invoice.test.js`) runs using Node's built-in test runner and checks:
- **Half-paisa rounding up:** `67.365` rounds up to `67.37`
- **All allowed GST rates:** `0%`, `5%`, `18%`, and `40%`
- **Exact assignment tax example:**
  - Items:
    | Item | Quantity | Unit price (₹) | GST rate | Taxable value (₹) |
    |---|---|---|---|---|
    | Visiting cards | 3 | 249.50 | 18% | 748.50 |
    | Paper bags | 10 | 42.00 | 5% | 420.00 |
  - Expected server-calculated totals:
    | Amount (₹) | Customer in Maharashtra | Customer in Karnataka |
    |---|---|---|
    | Taxable value | 1,168.50 | 1,168.50 |
    | CGST | 77.87 | – |
    | SGST | 77.87 | – |
    | IGST | – | 155.73 |
    | **Invoice total** | **1,324.24** | **1,324.23** |
- **Payment lifecycle on the Maharashtra invoice:**
  1. Initial status is **Unpaid** (balance `₹1,324.24`).
  2. Record payment of **₹1,000.00** → balance becomes **₹324.24**, status becomes **Partially paid**.
  3. Attempt payment of **₹324.25** (or `0`, `-5`, `abc`, `""`) → **rejected** with HTTP `400` and a clear error message.
  4. Record payment of **₹324.24** → balance becomes **₹0.00**, status becomes **Paid**.
- **Server-side validation:** Rejects empty customer name, invalid date (e.g., `2026-02-30`), empty items list, negative quantity, zero unit price, blank GST rate, and disallowed GST rate (e.g., `12%`).

### Optional: MySQL Integration Test
To also run `backend/test/mysql.integration.test.js` against a live MySQL server (creates `gst_invoices_test` and runs the exact same example end-to-end):
```bash
cd backend
# Windows PowerShell:
$env:RUN_MYSQL_TESTS="true"; npm test
# macOS/Linux:
RUN_MYSQL_TESTS=true npm test
```

## Unfinished
- **No edit or delete UI** for invoices or payments (`DELETE /api/invoices/:id` is implemented on the backend API only, with no button in the UI).
- **No search, filtering, or pagination** on the invoice list.
- **No printable / PDF invoice download** feature.
- **No customer address, pincode, or phone fields** (kept intentionally simple to match the assignment scope).
- **No authentication / multi-user support** (single shop-owner app, not required by the assignment).
- **Shop header details** (`email`, `gstin`) in `frontend/src/shopInfo.js` are left blank for the shop owner to fill in.
