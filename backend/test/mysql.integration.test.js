import test from 'node:test';
import assert from 'node:assert/strict';
import { getConfig } from '../src/config/env.js';
import { createPool, ensureDatabaseExists, initSchema } from '../src/config/database.js';
import { createInvoiceModel } from '../src/models/invoiceModel.js';
import { createApp } from '../src/app.js';

const shouldRun = process.env.RUN_MYSQL_TESTS === 'true';

test('MySQL end-to-end assignment example', { skip: !shouldRun }, async (t) => {
  const baseConfig = getConfig().db;
  const dbConfig = {
    ...baseConfig,
    url: '',
    database: process.env.TEST_DB_NAME || 'gst_invoices_test',
  };

  await ensureDatabaseExists(dbConfig);
  const pool = createPool(dbConfig);
  await initSchema(pool);
  await pool.query('DELETE FROM payments');
  await pool.query('DELETE FROM items');
  await pool.query('DELETE FROM invoices');
  await pool.query('UPDATE invoice_counter SET next_no = 1 WHERE id = 1');

  const app = createApp({ invoiceModel: createInvoiceModel(pool) });
  const server = app.listen(0);
  t.after(async () => {
    server.close();
    await pool.end();
  });

  const base = `http://localhost:${server.address().port}/api/invoices`;
  const post = async (path, body) => {
    const res = await fetch(base + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return { statusCode: res.status, ...(await res.json()) };
  };

  const items = [
    { description: 'Visiting cards', qty: '3', price: '249.50', rate: 18 },
    { description: 'Paper bags', qty: '10', price: '42.00', rate: 5 },
  ];
  const bill = {
    customer: 'Asha Traders',
    address: '123 Main Road, Market Yard',
    pincode: '411001',
    phone: '9876543210',
    date: '2026-12-29',
    items,
  };

  const mh = await post('', { ...bill, state: 'Maharashtra' });
  assert.deepEqual([mh.taxable, mh.cgst, mh.sgst, mh.igst, mh.total], [116850, 7787, 7787, 0, 132424]);
  const ka = await post('', { ...bill, state: 'Karnataka' });
  assert.deepEqual([ka.cgst, ka.igst, ka.total], [0, 15573, 132423]);

  const first = await post(`/${mh.id}/payments`, { amount: '1000.00' });
  assert.deepEqual([first.balance, first.status], [32424, 'Partially paid']);
  assert.equal((await post(`/${mh.id}/payments`, { amount: '324.25' })).statusCode, 400);
  const second = await post(`/${mh.id}/payments`, { amount: '324.24' });
  assert.deepEqual([second.balance, second.status], [0, 'Paid']);
});
