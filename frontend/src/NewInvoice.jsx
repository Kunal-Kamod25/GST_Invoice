import { useState } from 'react';
import { api } from './api.js';

const STATES = ['Maharashtra', 'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal'];

const GST_RATES = [0, 5, 18, 40];
const blankItem = () => ({ key: crypto.randomUUID(), description: '', qty: '1', price: '', rate: '' });
const LABELS = { description: 'Description', qty: 'Quantity', price: 'Unit price (₹)', rate: 'GST' };
const today = () => new Date().toLocaleDateString('en-CA'); // yyyy-mm-dd in local time
const isRealDate = (v) =>
  /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  !Number.isNaN(Date.parse(v)) &&
  new Date(v).toISOString().startsWith(v);
const toUnits = (value, places) => {
  const text = String(value ?? '').trim();
  if (!new RegExp(`^\\d{1,7}(\\.\\d{1,${places}})?$`).test(text)) return null;
  const [whole, frac = ''] = text.split('.');
  return Number(whole + frac.padEnd(places, '0'));
};

function validateInvoice(form, items) {
  const errors = {};
  if (!form.customer.trim()) errors.customer = 'Enter the customer name.';
  if (!form.address.trim()) errors.address = 'Enter the customer address.';
  else if (form.address.trim().length > 500) errors.address = 'Address must be 500 characters or fewer.';
  if (!/^\d{6}$/.test(form.pincode.trim())) errors.pincode = 'Enter a valid 6-digit pincode.';
  if (!/^\d{10}$/.test(form.phone.trim())) errors.phone = 'Enter a valid 10-digit phone number.';
  if (!form.state || !STATES.includes(form.state)) errors.state = 'Select the customer state.';
  if (!isRealDate(form.date.trim())) errors.date = 'Enter a valid invoice date.';
  if (!items.length) return { errors, message: 'Add at least one item.' };

  items.forEach((it, idx) => {
    const row = `Item ${idx + 1}:`;
    if (!it.description.trim()) errors[`${it.key}:description`] = `${row} enter a description.`;
    if (!toUnits(it.qty, 3)) errors[`${it.key}:qty`] = `${row} quantity must be more than 0 (up to 3 decimals).`;
    if (!toUnits(it.price, 2)) errors[`${it.key}:price`] = `${row} unit price must be more than 0 (up to 2 decimals).`;
    const rateText = String(it.rate ?? '').trim();
    if (rateText === '' || !GST_RATES.includes(Number(rateText))) {
      errors[`${it.key}:rate`] = `${row} select a GST rate.`;
    }
  });

  const messages = Object.values(errors);
  const message = messages.length === 0
    ? ''
    : messages.length === 1
      ? messages[0]
      : `${messages[0]} (${messages.length - 1} more required ${messages.length - 1 === 1 ? 'field' : 'fields'})`;
  return { errors, message };
}

const Req = () => <span className="req" aria-hidden="true">*</span>;

export default function NewInvoice() {
  const [form, setForm] = useState({ customer: '', address: '', pincode: '', phone: '', state: '', date: today() });
  const [items, setItems] = useState([blankItem()]);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const clearError = (id) => {
    if (!fieldErrors[id]) return;
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const field = (name) => ({
    value: form[name],
    required: true,
    'aria-invalid': fieldErrors[name] ? true : undefined,
    onChange: (e) => {
      setForm({ ...form, [name]: e.target.value });
      clearError(name);
    },
  });

  const itemField = (key, name) => ({
    'aria-label': LABELS[name],
    required: true,
    'aria-invalid': fieldErrors[`${key}:${name}`] ? true : undefined,
    value: items.find((i) => i.key === key)[name],
    onChange: (e) => {
      setItems(items.map((i) => (i.key === key ? { ...i, [name]: e.target.value } : i)));
      clearError(`${key}:${name}`);
    },
  });

  const removeItem = (key) => {
    if (items.length === 1) return;
    setItems(items.filter((x) => x.key !== key));
    setFieldErrors((prev) => {
      const next = {};
      for (const [k, v] of Object.entries(prev)) {
        if (!k.startsWith(`${key}:`)) next[k] = v;
      }
      return next;
    });
  };

  async function save(e) {
    e.preventDefault();
    const { errors, message } = validateInvoice(form, items);
    if (message) {
      setFieldErrors(errors);
      setError(message);
      return;
    }
    setFieldErrors({});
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
        <label><span>Customer name <Req /></span><input {...field('customer')} /></label>
        <label><span>State <Req /></span><select {...field('state')}><option value="">Select state</option>{STATES.map((s) => <option key={s}>{s}</option>)}</select></label>
        <label><span>Invoice date <Req /></span><input type="date" {...field('date')} /></label>
      </div>
      <div className="row row-address">
        <label className="address-field"><span>Address <Req /></span><input maxLength={500} placeholder="Street, area, city" {...field('address')} /></label>
        <label className="pincode-field"><span>Pincode <Req /></span><input inputMode="numeric" maxLength={6} placeholder="6-digit pincode" {...field('pincode')} /></label>
        <label className="phone-field"><span>Phone number <Req /></span><input type="tel" inputMode="numeric" maxLength={10} placeholder="10-digit mobile" {...field('phone')} /></label>
      </div>
      <h2>Items</h2>
      <div className="items-table">
        <div className="item head">
          <span className="idx">Sr. No.</span>
          <span>Description <Req /></span>
          <span>Quantity <Req /></span>
          <span>Unit price (₹) <Req /></span>
          <span>GST <Req /></span>
          <span className="item-action-head">Action</span>
        </div>
        {items.map((i, idx) => (
          <div className="item" key={i.key}>
            <span className="item-idx"><span className="item-mobile-title">Item </span>{idx + 1}</span>
            <label className="item-desc"><span className="item-label">{LABELS.description} <Req /></span><input {...itemField(i.key, 'description')} /></label>
            <label className="item-qty"><span className="item-label">{LABELS.qty} <Req /></span><input inputMode="decimal" {...itemField(i.key, 'qty')} /></label>
            <label className="item-price"><span className="item-label">{LABELS.price} <Req /></span><input inputMode="decimal" {...itemField(i.key, 'price')} /></label>
            <label className="item-rate"><span className="item-label">{LABELS.rate} <Req /></span><select {...itemField(i.key, 'rate')}><option value="">Select GST</option>{GST_RATES.map((r) => <option key={r} value={r}>{r}%</option>)}</select></label>
            <div className="item-action"><button type="button" className="link item-remove" disabled={items.length === 1} onClick={() => removeItem(i.key)}>Remove</button></div>
          </div>
        ))}
      </div>
      <p className="add-item-row"><button type="button" className="link" onClick={() => setItems([...items, blankItem()])}>Add another item</button></p>
      {error && <p className="error" role="alert">{error}</p>}
      <p><button className="button" disabled={saving}>{saving ? 'Saving…' : 'Save invoice'}</button></p>
    </form>
  );
}
