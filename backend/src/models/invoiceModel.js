import { calcInvoice } from '../utils/money.js';
import { fail, todayLocal } from '../utils/validation.js';

function normalizeItem(row) {
  return {
    id: Number(row.id),
    invoice_id: Number(row.invoice_id),
    description: row.description,
    qty: Number(row.qty),
    price: Number(row.price),
    rate: Number(row.rate),
  };
}

function normalizePayment(row) {
  return {
    id: Number(row.id),
    invoice_id: Number(row.invoice_id),
    amount: Number(row.amount),
    paid_on: row.paid_on,
  };
}

export function createInvoiceModel(pool) {
  async function loadRecord(conn, id) {
    const [invoiceRows] = await conn.query(
      "SELECT id, customer, state, DATE_FORMAT(date, '%Y-%m-%d') AS date FROM invoices WHERE id = ?",
      [id]
    );
    if (invoiceRows.length === 0) return null;

    const [itemRows] = await conn.query(
      'SELECT id, invoice_id, description, qty, price, rate FROM items WHERE invoice_id = ? ORDER BY id',
      [id]
    );
    const [paymentRows] = await conn.query(
      "SELECT id, invoice_id, amount, DATE_FORMAT(paid_on, '%Y-%m-%d') AS paid_on FROM payments WHERE invoice_id = ? ORDER BY id",
      [id]
    );

    return {
      invoice: { ...invoiceRows[0], id: Number(invoiceRows[0].id) },
      items: itemRows.map(normalizeItem),
      payments: paymentRows.map(normalizePayment),
    };
  }

  return {
    async ping() {
      await pool.query('SELECT 1');
    },

    async findAll() {
      const [invoiceRows] = await pool.query(
        "SELECT id, customer, state, DATE_FORMAT(date, '%Y-%m-%d') AS date FROM invoices ORDER BY id DESC"
      );
      if (invoiceRows.length === 0) return [];

      const [itemRows] = await pool.query(
        'SELECT id, invoice_id, description, qty, price, rate FROM items ORDER BY id'
      );
      const [paymentRows] = await pool.query(
        "SELECT id, invoice_id, amount, DATE_FORMAT(paid_on, '%Y-%m-%d') AS paid_on FROM payments ORDER BY id"
      );

      const itemsByInvoice = new Map();
      for (const row of itemRows) {
        const key = Number(row.invoice_id);
        if (!itemsByInvoice.has(key)) itemsByInvoice.set(key, []);
        itemsByInvoice.get(key).push(normalizeItem(row));
      }

      const paymentsByInvoice = new Map();
      for (const row of paymentRows) {
        const key = Number(row.invoice_id);
        if (!paymentsByInvoice.has(key)) paymentsByInvoice.set(key, []);
        paymentsByInvoice.get(key).push(normalizePayment(row));
      }

      return invoiceRows.map((row) => {
        const id = Number(row.id);
        return {
          invoice: { ...row, id },
          items: itemsByInvoice.get(id) || [],
          payments: paymentsByInvoice.get(id) || [],
        };
      });
    },

    async findById(id) {
      return loadRecord(pool, id);
    },

    async create({ customer, state, date, items }) {
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const [result] = await conn.query(
          'INSERT INTO invoices (customer, state, date) VALUES (?, ?, ?)',
          [customer, state, date]
        );
        const invoiceId = Number(result.insertId);

        const itemValues = items.map((it) => [
          invoiceId,
          it.description,
          it.qty,
          it.price,
          it.rate,
        ]);
        await conn.query(
          'INSERT INTO items (invoice_id, description, qty, price, rate) VALUES ?',
          [itemValues]
        );

        await conn.commit();
        return await loadRecord(conn, invoiceId);
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
    },

    async recordPayment(invoiceId, amount) {
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();

        // Lock the invoice row so concurrent payments cannot both pass the balance check.
        const [lockedRows] = await conn.query(
          "SELECT id, customer, state, DATE_FORMAT(date, '%Y-%m-%d') AS date FROM invoices WHERE id = ? FOR UPDATE",
          [invoiceId]
        );
        if (lockedRows.length === 0) throw fail('Invoice not found.', 404);

        const [itemRows] = await conn.query(
          'SELECT id, invoice_id, description, qty, price, rate FROM items WHERE invoice_id = ? ORDER BY id',
          [invoiceId]
        );
        const [paymentRows] = await conn.query(
          "SELECT id, invoice_id, amount, DATE_FORMAT(paid_on, '%Y-%m-%d') AS paid_on FROM payments WHERE invoice_id = ? ORDER BY id",
          [invoiceId]
        );

        const { totals } = calcInvoice(itemRows.map(normalizeItem), lockedRows[0].state);
        const paid = paymentRows.reduce((sum, p) => sum + Number(p.amount), 0);
        const balance = totals.total - paid;

        if (amount > balance) {
          throw fail(`Payment is more than the balance of ₹${(balance / 100).toFixed(2)}.`);
        }

        await conn.query(
          'INSERT INTO payments (invoice_id, amount, paid_on) VALUES (?, ?, ?)',
          [invoiceId, amount, todayLocal()]
        );

        await conn.commit();
        return await loadRecord(conn, invoiceId);
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
    },
  };
}
