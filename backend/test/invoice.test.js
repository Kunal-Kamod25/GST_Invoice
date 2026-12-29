import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { calcItem, calcInvoice } from '../src/utils/money.js';
import { fail, todayLocal } from '../src/utils/validation.js';

// In-memory model matching the createInvoiceModel contract for fast unit/API tests.
function createMemoryInvoiceModel() {
  let nextInvoiceId = 1;
  let nextItemId = 1;
  let nextPaymentId = 1;
  const records = new Map();

  const clone = (rec) => ({
    invoice: { ...rec.invoice },
    items: rec.items.map((i) => ({ ...i })),
    payments: rec.payments.map((p) => ({ ...p })),
  });

  return {
    async ping() {},
    async findAll() {
      return [...records.values()].reverse().map(clone);
    },
    async findById(id) {
      const rec = records.get(id);
      return rec ? clone(rec) : null;
    },
    async create({ customer, address, pincode, phone, state, date, items }) {
      const id = nextInvoiceId++;
      const rec = {
        invoice: { id, invoice_no: id, customer, address, pincode, phone, state, date },
        items: items.map((it) => ({ id: nextItemId++, invoice_id: id, ...it })),
        payments: [],
      };
      records.set(id, rec);
      return clone(rec);
    },
    async recordPayment(invoiceId, amount) {
      const rec = records.get(invoiceId);
      if (!rec) throw fail('Invoice not found.', 404);
      const { totals } = calcInvoice(rec.items, rec.invoice.state);
      const paid = rec.payments.reduce((sum, p) => sum + p.amount, 0);
      const balance = totals.total - paid;
      if (amount > balance) {
        throw fail(`Payment is more than the balance of ₹${(balance / 100).toFixed(2)}.`);
      }
      rec.payments.push({
        id: nextPaymentId++,
        invoice_id: invoiceId,
        amount,
        paid_on: todayLocal(),
      });
      return clone(rec);
    },
  };
}

// The exact example from the assignment sheet.
const exampleItems = [
  { description: 'Visiting cards', qty: '3', price: '249.50', rate: 18 },
  { description: 'Paper bags', qty: '10', price: '42.00', rate: 5 },
];

test('half a paisa rounds up (67.365 -> 67.37)', () => {
  assert.equal(calcItem({ qty: 1000, price: 74850, rate: 18 }, true).cgst, 6737);
});

test('supports all allowed GST rates (0, 5, 18, 40)', () => {
  assert.equal(calcItem({ qty: 1000, price: 10000, rate: 0 }, true).cgst, 0);
  assert.equal(calcItem({ qty: 1000, price: 10000, rate: 5 }, false).igst, 500);
  assert.equal(calcItem({ qty: 1000, price: 10000, rate: 18 }, true).sgst, 900);
  assert.equal(calcItem({ qty: 1000, price: 10000, rate: 40 }, false).igst, 4000);
});

test('assignment example: tax, payments, and invalid input', async (t) => {
  const app = createApp({ invoiceModel: createMemoryInvoiceModel() });
  const server = app.listen(0);
  t.after(() => server.close());

  const root = `http://localhost:${server.address().port}/api`;
  const base = `${root}/invoices`;

  const post = async (path, body) => {
    const res = await fetch(base + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return { statusCode: res.status, ...(await res.json()) };
  };

  const health = await fetch(`${root}/health`);
  assert.equal(health.status, 200);

  const bill = {
    customer: 'Asha Traders',
    address: '123 Main Road, Market Yard',
    pincode: '411001',
    phone: '9876543210',
    date: '2026-12-29',
    items: exampleItems,
  };

  // Maharashtra invoice (CGST + SGST)
  const mh = await post('', { ...bill, state: 'Maharashtra' });
  assert.equal(mh.statusCode, 201);
  assert.deepEqual(
    [mh.taxable, mh.cgst, mh.sgst, mh.igst, mh.total, mh.balance, mh.status],
    [116850, 7787, 7787, 0, 132424, 132424, 'Unpaid']
  );

  // Karnataka invoice (IGST)
  const ka = await post('', { ...bill, state: 'Karnataka' });
  assert.equal(ka.statusCode, 201);
  assert.deepEqual(
    [ka.taxable, ka.cgst, ka.sgst, ka.igst, ka.total],
    [116850, 0, 0, 15573, 132423]
  );
  assert.equal(mh.number, 'INV-0001');
  assert.equal(ka.number, 'INV-0002');
  assert.notEqual(mh.number, ka.number);

  // Payment flow on Maharashtra invoice
  const pay = (amount) => post(`/${mh.id}/payments`, { amount });
  const first = await pay('1000.00');
  assert.equal(first.statusCode, 201);
  assert.deepEqual([first.balance, first.status], [32424, 'Partially paid']);

  for (const bad of ['324.25', '0', '-5', 'abc', '']) {
    assert.equal((await pay(bad)).statusCode, 400);
  }

  const final = await pay('324.24');
  assert.equal(final.statusCode, 201);
  assert.deepEqual([final.balance, final.status], [0, 'Paid']);

  // Invalid invoice inputs
  assert.equal((await post('', { ...bill, customer: '  ', state: 'Goa' })).statusCode, 400);
  assert.equal((await post('', { ...bill, address: '  ', state: 'Goa' })).statusCode, 400);
  assert.equal((await post('', { ...bill, pincode: '4110', state: 'Goa' })).statusCode, 400);
  assert.equal((await post('', { ...bill, pincode: 'abcdef', state: 'Goa' })).statusCode, 400);
  assert.equal((await post('', { ...bill, phone: '98765', state: 'Goa' })).statusCode, 400);
  assert.equal((await post('', { ...bill, phone: 'abcdefghij', state: 'Goa' })).statusCode, 400);
  assert.equal((await post('', { ...bill, state: 'Goa', date: '2026-02-30' })).statusCode, 400);
  assert.equal((await post('', { ...bill, state: 'Goa', items: [] })).statusCode, 400);
  assert.equal(
    (await post('', { ...bill, state: 'Goa', items: [{ ...exampleItems[0], qty: '-1' }] }))
      .statusCode,
    400
  );
  assert.equal(
    (await post('', { ...bill, state: 'Goa', items: [{ ...exampleItems[0], price: '0' }] }))
      .statusCode,
    400
  );
  assert.equal(
    (await post('', { ...bill, state: 'Goa', items: [{ ...exampleItems[0], rate: '   ' }] }))
      .statusCode,
    400
  );
  assert.equal(
    (await post('', { ...bill, state: 'Goa', items: [{ ...exampleItems[0], rate: 12 }] }))
      .statusCode,
    400
  );

  // Invoice list & 404
  const listRes = await fetch(base);
  assert.equal(listRes.status, 200);
  const list = await listRes.json();
  assert.equal(list.length, 2);

  const missingRes = await fetch(`${base}/99999`);
  assert.equal(missingRes.status, 404);
});
