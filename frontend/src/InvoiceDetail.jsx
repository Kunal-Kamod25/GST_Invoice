import { useEffect, useState } from 'react';
import { api, rupees } from './api.js';
import { Status } from './InvoiceList.jsx';

export default function InvoiceDetail({ id }) {
  const [inv, setInv] = useState(null);
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { api(`/${id}`).then(setInv).catch((e) => setError(e.message)); }, [id]);

  if (!inv) return <p className={error ? 'error' : ''}>{error || 'Loading…'}</p>;

  async function pay(e) {
    e.preventDefault();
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

  const sameState = inv.state === 'Maharashtra';
  const summary = [['Taxable value', inv.taxable], ...(sameState ? [['CGST', inv.cgst], ['SGST', inv.sgst]] : [['IGST', inv.igst]]),
    ['Invoice total', inv.total], ['Paid', inv.paid], ['Balance', inv.balance]];

  return (
    <>
      <h1><span className="serial">{inv.number}</span> {inv.customer} <Status value={inv.status} /></h1>
      <p>{inv.state}, dated {inv.date.split('-').reverse().join('/')}</p>
      <div className="scroll">
        <table>
          <thead><tr><th>Item</th><th className="num">Qty</th><th className="num">Price</th><th className="num">GST</th><th className="num">Taxable</th><th className="num">Tax</th></tr></thead>
          <tbody>
            {inv.items.map((i) => (
              <tr key={i.id}>
                <td>{i.description}</td><td className="num">{i.qty / 1000}</td><td className="num">{rupees(i.price)}</td>
                <td className="num">{i.rate}%</td><td className="num">{rupees(i.taxable)}</td><td className="num">{rupees(i.cgst + i.sgst + i.igst)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="summary-col">
        <dl>
          {summary.map(([label, value]) => (
            <div key={label} className={label === 'Invoice total' ? 'total-row' : undefined}>
              <dt>{label}</dt>
              <dd>{rupees(value)}</dd>
            </div>
          ))}
        </dl>

        <section className="payments-section">
          <h2>Payments</h2>
          {inv.payments.length ? (
            <dl className="payments-list">
              {inv.payments.map((p) => (
                <div key={p.id}>
                  <dt>Received on {p.paid_on.split('-').reverse().join('/')}</dt>
                  <dd>{rupees(p.amount)}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="muted">No payment recorded yet.</p>
          )}
          {inv.balance > 0 && (
            <form onSubmit={pay} className="pay-form" noValidate>
              <label>
                Amount received (₹)
                <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
              </label>
              <button className="button" disabled={busy}>Record payment</button>
            </form>
          )}
          {error && <p className="error" role="alert">{error}</p>}
        </section>
      </div>
    </>
  );
}
