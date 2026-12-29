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

### Prerequisites
- **Node.js 20.12+** (tested on Node 22)
- **MySQL 8.0+** (or MySQL 9.x), or Docker Desktop

### 1. Start MySQL
- **Local MySQL:** Ensure your MySQL Server service is running on port `3306`.
- **Docker:** Run `docker compose up -d` from the repository root.

### 2. Run the backend
```bash
cd backend
cp .env.example .env    # Windows PowerShell: Copy-Item .env.example .env
# Edit .env and set DB_PASSWORD (and DB_USER/DB_HOST/DB_NAME if different)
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
In development, Vite proxies `/api` requests to `http://localhost:4000`, so `frontend/.env` is not needed locally.

## Run Tests

```bash
cd backend
npm test
```

The test suite covers:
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

## Unfinished
- No edit or delete UI for invoices and payments (`DELETE /api/invoices/:id` is available on the backend API only).
- No search, filtering, or pagination on the invoice list.
- No printable/PDF invoice download.
- Business details in `frontend/src/shopInfo.js` (`email`, `gstin`) are left blank to be filled in with your real shop info.
