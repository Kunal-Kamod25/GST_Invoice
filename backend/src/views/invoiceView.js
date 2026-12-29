import { calcInvoice } from '../utils/money.js';

export function formatInvoice({ invoice, items, payments }) {
  const { lines, totals } = calcInvoice(items, invoice.state);
  const paid = payments.reduce((sum, p) => sum + Number(p.amount), 0);
  const balance = totals.total - paid;
  const status = balance === 0 ? 'Paid' : paid === 0 ? 'Unpaid' : 'Partially paid';
  const seq = invoice.invoice_no ?? invoice.id;
  const number = `INV-${String(seq).padStart(4, '0')}`;

  return {
    id: Number(invoice.id),
    number,
    customer: invoice.customer,
    address: invoice.address || '',
    pincode: invoice.pincode || '',
    phone: invoice.phone || '',
    state: invoice.state,
    date: invoice.date,
    items: lines.map((line) => ({
      id: Number(line.id),
      invoice_id: Number(line.invoice_id),
      description: line.description,
      qty: Number(line.qty),
      price: Number(line.price),
      rate: Number(line.rate),
      taxable: line.taxable,
      cgst: line.cgst,
      sgst: line.sgst,
      igst: line.igst,
    })),
    payments: payments.map((p) => ({
      id: Number(p.id),
      invoice_id: Number(p.invoice_id),
      amount: Number(p.amount),
      paid_on: p.paid_on,
    })),
    ...totals,
    paid,
    balance,
    status,
  };
}

export function formatInvoiceList(records) {
  return records.map(formatInvoice);
}
