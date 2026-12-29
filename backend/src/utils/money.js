// All money is kept in integer paise so floating-point errors can never occur.
export const SHOP_STATE = 'Maharashtra';
export const GST_RATES = [0, 5, 18, 40];

// "249.5" with 2 decimal places -> 24950. Returns null for negatives, text, or extra decimals.
export function toUnits(value, places) {
  const text = String(value ?? '').trim();
  if (!new RegExp(`^\\d{1,7}(\\.\\d{1,${places}})?$`).test(text)) return null;
  const [whole, frac = ''] = text.split('.');
  return Number(whole + frac.padEnd(places, '0'));
}

// Integer division where exactly half rounds up (amounts are never negative here).
// BigInt prevents overflow when multiplying quantity (thousandths) by price (paise).
const divRound = (n, d) => Number((n * 2n + d) / (d * 2n));

// qty is in thousandths, price in paise. Each tax is calculated and rounded per item.
export function calcItem({ qty, price, rate }, sameState) {
  const taxable = divRound(BigInt(qty) * BigInt(price), 1000n);
  const tax = (divisor) => divRound(BigInt(taxable) * BigInt(rate), divisor);
  const half = sameState ? tax(200n) : 0;
  return {
    taxable,
    cgst: half,
    sgst: half,
    igst: sameState ? 0 : tax(100n),
  };
}

export function calcInvoice(items, state) {
  const sameState = state === SHOP_STATE;
  const lines = items.map((item) => ({
    ...item,
    ...calcItem(item, sameState),
  }));
  const sum = (key) => lines.reduce((total, line) => total + line[key], 0);
  const totals = {
    taxable: sum('taxable'),
    cgst: sum('cgst'),
    sgst: sum('sgst'),
    igst: sum('igst'),
  };
  totals.total = totals.taxable + totals.cgst + totals.sgst + totals.igst;
  return { lines, totals };
}
