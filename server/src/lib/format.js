// Indian formatting for emails (rule 11): ₹ with Indian digit grouping, DD/MM/YYYY, IST.

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
const dateTime = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

/** "1500" -> "₹1,500.00" (Decimal, number or string) */
export const formatINR = (value) => inr.format(Number(value));

/** Date -> "16/12/2026, 2:05 pm" in Indian time */
export const formatDateTimeIST = (value) => dateTime.format(new Date(value));

/** Calendar year in India (an order at 00:30 IST on 1 January belongs to the new year). */
export function yearInIndia(date = new Date()) {
  return Number(
    new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', year: 'numeric' }).format(date),
  );
}

const PACK_UNITS = { G: 'g', KG: 'kg', TONNE: 'tonne', ML: 'mL', L: 'L', KL: 'kL' };

/** (25, 'KG', 'HDPE Bag') -> "25 kg HDPE Bag" */
export function formatPack(packSize, packUnit, packagingType) {
  const size = Number(packSize).toLocaleString('en-IN', { maximumFractionDigits: 3 });
  return [`${size} ${PACK_UNITS[packUnit] ?? packUnit}`, packagingType].filter(Boolean).join(' ');
}

/** 9876543210 -> "+91 98765 43210" */
export const formatPhone = (value) =>
  /^\d{10}$/.test(value ?? '') ? `+91 ${value.slice(0, 5)} ${value.slice(5)}` : (value ?? '');
