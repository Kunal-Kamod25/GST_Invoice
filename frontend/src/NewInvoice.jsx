import { useState } from 'react';
import { api } from './api.js';

const STATES = ['Maharashtra', 'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal'];

const blankItem = () => ({ key: crypto.randomUUID(), description: '', qty: '1', price: '', rate: '18' });
const LABELS = { description: 'Description', qty: 'Quantity', price: 'Unit price (₹)', rate: 'GST' };
const today = () => new Date().toLocaleDateString('en-CA'); // yyyy-mm-dd in local time

export default function NewInvoice() {
  const [form, setForm] = useState({ customer: '', state: 'Maharashtra', date: today() });
  const [items, setItems] = useState([blankItem()]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const field = (name) => ({ value: form[name], onChange: (e) => setForm({ ...form, [name]: e.target.value }) });
  const itemField = (key, name) => ({
    'aria-label': LABELS[name],
    value: items.find((i) => i.key === key)[name],
    onChange: (e) => setItems(items.map((i) => (i.key === key ? { ...i, [name]: e.target.value } : i))),
  });

  async function save(e) {
    e.preventDefault();
    setError('');
    setSaving(true); // stops a double click from making two bills
    try {
      const invoice = await api('', { ...form, items });
      location.hash = `#/invoice/${invoice.id}`;
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} noValidate>
      <h1>New invoice</h1>
      <div className="row">
        <label>Customer name<input {...field('customer')} /></label>
        <label>State<select {...field('state')}>{STATES.map((s) => <option key={s}>{s}</option>)}</select></label>
        <label>Invoice date<input type="date" {...field('date')} /></label>
      </div>
      <h2>Items</h2>
      <div className="item head"><span>Description</span><span>Quantity</span><span>Unit price (₹)</span><span>GST</span></div>
      {items.map((i) => (
        <div className="item" key={i.key}>
          <label className="item-desc"><span className="item-label">{LABELS.description}</span><input {...itemField(i.key, 'description')} /></label>
          <label className="item-qty"><span className="item-label">{LABELS.qty}</span><input inputMode="decimal" {...itemField(i.key, 'qty')} /></label>
          <label className="item-price"><span className="item-label">{LABELS.price}</span><input inputMode="decimal" {...itemField(i.key, 'price')} /></label>
          <label className="item-rate"><span className="item-label">{LABELS.rate}</span><select {...itemField(i.key, 'rate')}>{[0, 5, 18, 40].map((r) => <option key={r} value={r}>{r}%</option>)}</select></label>
          <button type="button" className="link item-remove" onClick={() => setItems(items.filter((x) => x.key !== i.key))}>Remove</button>
        </div>
      ))}
      <button type="button" className="link" onClick={() => setItems([...items, blankItem()])}>Add another item</button>
      {error && <p className="error" role="alert">{error}</p>}
      <p><button className="button" disabled={saving}>{saving ? 'Saving…' : 'Save invoice'}</button></p>
    </form>
  );
}
