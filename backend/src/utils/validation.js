import { GST_RATES, toUnits } from './money.js';

export class HttpError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

export const fail = (message, status = 400) => new HttpError(message, status);

export const isRealDate = (value) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(value)) &&
  new Date(value).toISOString().startsWith(value);

export const todayLocal = () => new Date().toLocaleDateString('en-CA');

export function parseInvoiceId(rawId) {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    throw fail('Invoice not found.', 404);
  }
  return id;
}

export function validateInvoicePayload(body = {}) {
  const customer = String(body.customer ?? '').trim();
  const address = String(body.address ?? '').trim();
  const pincode = String(body.pincode ?? '').trim();
  const phone = String(body.phone ?? '').trim();
  const state = String(body.state ?? '').trim();
  const date = String(body.date ?? '').trim();

  if (!customer) throw fail('Enter the customer name.');
  if (!address) throw fail('Enter the customer address.');
  if (address.length > 500) throw fail('Address must be 500 characters or fewer.');
  if (!/^\d{6}$/.test(pincode)) throw fail('Enter a valid 6-digit pincode.');
  if (!/^\d{10}$/.test(phone)) throw fail('Enter a valid 10-digit phone number.');
  if (!state) throw fail('Select the customer state.');
  if (!isRealDate(date)) throw fail('Enter a valid invoice date.');
  if (!Array.isArray(body.items) || body.items.length === 0) {
    throw fail('Add at least one item.');
  }

  const items = body.items.map((raw, index) => {
    const row = `Item ${index + 1}:`;
    const description = String(raw?.description ?? '').trim();
    const qty = toUnits(raw?.qty, 3);
    const price = toUnits(raw?.price, 2);
    const rateText = String(raw?.rate ?? '').trim();
    const rate = Number(rateText);

    if (!description) throw fail(`${row} enter a description.`);
    if (!qty) throw fail(`${row} quantity must be more than 0 (up to 3 decimals).`);
    if (!price) throw fail(`${row} unit price must be more than 0 (up to 2 decimals).`);
    if (rateText === '' || !GST_RATES.includes(rate)) {
      throw fail(`${row} GST rate must be 0, 5, 18 or 40.`);
    }

    return { description, qty, price, rate };
  });

  return { customer, address, pincode, phone, state, date, items };
}

export function validatePaymentPayload(body = {}) {
  const amount = toUnits(body?.amount, 2);
  if (!amount) {
    throw fail('Payment must be more than 0 (up to 2 decimals).');
  }
  return { amount };
}
