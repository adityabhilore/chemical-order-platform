// Indian formats used everywhere in the app (business rule 11).
// Always use these helpers; never format money or dates by hand in a component.

const TIME_ZONE = 'Asia/Kolkata';

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const numberFormatter = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 3 });

const dateFormatter = new Intl.DateTimeFormat('en-IN', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: TIME_ZONE,
});

const dateLongFormatter = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: TIME_ZONE,
});

const dateTimeFormatter = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
  timeZone: TIME_ZONE,
});

function toNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  const number = typeof value === 'number' ? value : Number(value); // API sends decimals as strings
  return Number.isFinite(number) ? number : null;
}

function toDate(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** 1250000.5 -> "₹12,50,000.50" (Indian lakh grouping). Returns '' for missing values. */
export function formatINR(value) {
  const number = toNumber(value);
  return number === null ? '' : inrFormatter.format(number);
}

/** 12500.125 -> "12,500.125" */
export function formatNumber(value) {
  const number = toNumber(value);
  return number === null ? '' : numberFormatter.format(number);
}

/** -> "16/12/2026" (DD/MM/YYYY, India time) */
export function formatDate(value) {
  const date = toDate(value);
  return date ? dateFormatter.format(date) : '';
}

/** -> "16 Dec 2026" */
export function formatDateLong(value) {
  const date = toDate(value);
  return date ? dateLongFormatter.format(date) : '';
}

/** -> "16 Dec 2026, 8:35 pm" */
export function formatDateTime(value) {
  const date = toDate(value);
  return date ? dateTimeFormatter.format(date) : '';
}

const PACK_UNIT_LABELS = { G: 'g', KG: 'kg', TONNE: 'tonne', ML: 'mL', L: 'L', KL: 'kL' };

/** (25, 'KG', 'HDPE Bag') -> "25 kg HDPE Bag" */
export function formatPack(packSize, packUnit, packagingType) {
  const size = formatNumber(packSize);
  const unit = PACK_UNIT_LABELS[packUnit] ?? packUnit ?? '';
  return [size && `${size} ${unit}`.trim(), packagingType].filter(Boolean).join(' ');
}

/** 10-digit Indian mobile number → "+91 98765 43210". Anything else is shown as given. */
export function formatPhone(value) {
  if (!value) return '';
  return /^\d{10}$/.test(value) ? `+91 ${value.slice(0, 5)} ${value.slice(5)}` : value;
}
