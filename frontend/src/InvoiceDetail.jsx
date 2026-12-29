import { useEffect, useState } from 'react';
import { api, rupees } from './api.js';
import { Status } from './InvoiceList.jsx';

export default function InvoiceDetail({ id }) {
  const [inv, setInv] = useState(null);
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState(false);
  useEffect(() => { api(`/${id}`).then(setInv).catch((e) => setError(e.message)); }, [id]);

  if (!inv) return <p className={error ? 'error' : ''}>{error || 'Loading…'}</p>;

  const toPaise = (value) => {
    const text = String(value ?? '').trim();
    if (!/^\d{1,7}(\.\d{1,2})?$/.test(text)) return null;
    const [whole, frac = ''] = text.split('.');
    return Number(whole + frac.padEnd(2, '0'));
  };

  async function pay(e) {
    e.preventDefault();
    const paise = toPaise(amount);
    if (!paise) {
      setError('Enter a payment amount greater than 0 (up to 2 decimals).');
      return;
    }
    if (paise > inv.balance) {
      setError(`Payment cannot exceed the balance of ${rupees(inv.balance)}.`);
      return;
    }
    setError('');
    setBusy(true);
    try {
      setInv(await api(`/${id}/payments`, { amount }));
      setAmount('');
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  async function removeInvoice() {
    if (!confirm(`Remove invoice ${inv.number} for ${inv.customer}? This cannot be undone.`)) {
      return;
    }
    setError('');
    setRemoving(true);
    try {
      await api(`/${id}`, undefined, 'DELETE');
      location.hash = '#/';
    } catch (err) {
      setError(err.message);
      setRemoving(false);
    }
  }

  const formattedDate = inv.date.split('-').reverse().join('/');
  const sameState = inv.state === 'Maharashtra';
  const summary = [
    ['Taxable value', rupees(inv.taxable)],
    ['CGST', sameState ? rupees(inv.cgst) : '–'],
    ['SGST', sameState ? rupees(inv.sgst) : '–'],
    ['IGST', sameState ? '–' : rupees(inv.igst)],
    ['Invoice total', rupees(inv.total)],
    ['Paid', rupees(inv.paid)],
    ['Balance', rupees(inv.balance)],
  ];

  return (
    <>
      <div className="invoice-head">
        <div className="bill-to">
          <div className="section-label">Bill To</div>
          <div className="customer-name">{inv.customer}</div>
          {inv.address && <div className="bill-address">{inv.address}</div>}
          <div>{[inv.state, inv.pincode].filter(Boolean).join(' - ')}</div>
          {inv.phone && <div>Phone: {inv.phone}</div>}
        </div>
        <div className="invoice-meta">
          <h1><span className="serial">{inv.number}</span> <Status value={inv.status} /></h1>
          <div>Date: {formattedDate}</div>
        </div>
      </div>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th className="idx">Sr. No.</th>
              <th>Item &amp; Description</th>
              <th className="num">Qty</th>
              <th className="num">Rate</th>
              <th className="num">GST</th>
              <th className="num">Taxable</th>
              <th className="num">Tax</th>
              <th className="num">Amount</th>
            </tr>
          </thead>
          <tbody>
            {inv.items.map((i, idx) => {
              const tax = i.cgst + i.sgst + i.igst;
              return (
                <tr key={i.id}>
                  <td className="idx">{idx + 1}</td>
                  <td>{i.description}</td>
                  <td className="num">{i.qty / 1000}</td>
                  <td className="num">{rupees(i.price)}</td>
                  <td className="num">{i.rate}%</td>
                  <td className="num">{rupees(i.taxable)}</td>
                  <td className="num">{rupees(tax)}</td>
                  <td className="num">{rupees(i.taxable + tax)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="summary-col">
        <table className="summary-table">
          <tbody>
            {summary.map(([label, value]) => {
              const cls = label === 'Invoice total' || label === 'Balance'
                ? 'highlight'
                : label === 'Taxable value'
                  ? 'sub-row'
                  : undefined;
              return (
                <tr key={label} className={cls}>
                  <td>{label}</td>
                  <td className="num">{value}</td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <section className="payments-section">
          <h2>Payments</h2>
          {inv.payments.length ? (
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th className="idx">Sr. No.</th>
                    <th>Date received</th>
                    <th className="num">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {inv.payments.map((p, idx) => (
                    <tr key={p.id}>
                      <td className="idx">{idx + 1}</td>
                      <td className="nowrap">{p.paid_on.split('-').reverse().join('/')}</td>
                      <td className="num">{rupees(p.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="muted">No payment recorded yet.</p>
          )}
          {inv.balance > 0 && (
            <form onSubmit={pay} className="pay-form no-print" noValidate>
              <label>
                Amount received (₹) <span className="req" aria-hidden="true">*</span>
                <input inputMode="decimal" required aria-invalid={error ? true : undefined} value={amount} onChange={(e) => { setAmount(e.target.value); if (error) setError(''); }} />
              </label>
              <button className="button" disabled={busy}>Record payment</button>
            </form>
          )}
          {error && <p className="error no-print" role="alert">{error}</p>}
        </section>
      </div>
      <footer className="invoice-actions no-print">
        <button type="button" className="button" onClick={() => window.print()}>Print invoice</button>
        <button type="button" className="button button-danger" disabled={removing} onClick={removeInvoice}>
          {removing ? 'Removing…' : 'Remove invoice'}
        </button>
      </footer>
    </>
  );
}
