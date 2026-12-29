import { useEffect, useState } from 'react';
import { api, rupees } from './api.js';

export const Status = ({ value }) => <span className={'status ' + value.split(' ')[0]}>{value}</span>;

export default function InvoiceList() {
  const [list, setList] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api('').then(setList).catch((e) => setError(e.message)); }, []);

  if (error) return <p className="error">{error}</p>;
  if (!list) return <p>Loading invoices…</p>;
  if (!list.length) return <p>No invoices yet. <a href="#/new">Create your first one</a>.</p>;

  // What the shop owner actually wants to know first.
  const due = list.reduce((sum, i) => sum + i.balance, 0);
  return (
    <>
      <h1>{rupees(due)} yet to be collected</h1>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th className="idx">Sr. No.</th>
              <th>Invoice</th>
              <th>Customer</th>
              <th>Date</th>
              <th className="num">Total</th>
              <th className="num">Balance</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {list.map((i, idx) => (
              <tr key={i.id}>
                <td className="idx">{idx + 1}</td>
                <td><a href={`#/invoice/${i.id}`} className="serial">{i.number}</a></td>
                <td>{i.customer}</td>
                <td className="nowrap">{i.date.split('-').reverse().join('/')}</td>
                <td className="num">{rupees(i.total)}</td>
                <td className="num">{rupees(i.balance)}</td>
                <td><Status value={i.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
