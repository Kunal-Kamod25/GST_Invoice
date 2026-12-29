# GST Invoice App

A web app for a Maharashtra shop owner to create GST invoices, view balances, and record full or partial payments.

**Stack:** React (Vite) + Node.js (Express, MVC architecture) + MySQL

## Live Deployment

- **Frontend (Vercel):** https://gst-invoice-rosy.vercel.app/
- **Backend API (Render):** https://gst-invoice-1.onrender.com
- **API Health Check:** https://gst-invoice-1.onrender.com/api/health
- **Database:** TiDB Cloud Starter (MySQL-compatible, TLS enabled)

> **Note:** The backend runs on Render's free tier, so if it has been idle for a while the first request may take ~30–50 seconds to wake up.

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
On startup, the backend automatically creates the `gst_invoices` database (when not using `DATABASE_URL`) and the `invoices`, `items`, and `payments` tables if they do not exist.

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
- Server-side validation (empty items, negative qty, zero price, invalid rate/date, missing customer/address/pincode/phone)

To also run the integration test against a live MySQL server (creates `gst_invoices_test`):
```bash
cd backend
# PowerShell:
$env:RUN_MYSQL_TESTS="true"; npm test
# macOS/Linux:
RUN_MYSQL_TESTS=true npm test
```

## Unfinished
- No edit for existing invoices, and no edit or delete for individual payments (deleting an entire invoice is supported).
- No search, filtering, or pagination on the invoice list.
- No server-generated PDF download (use the **Print invoice** button to print or save as PDF from the browser).
- Business details in `frontend/src/shopInfo.js` (`address`, `phone`, `email`, `gstin`) are left blank to be filled in with your real shop info.
