// Email texts. Every email has a plain-text version (always readable) and a simple
// HTML version. All values put into HTML are escaped.
// Wording rule: an order request is NOT a confirmed order (business rule 5).
import { env } from '../../config/env.js';
import { formatDateTimeIST, formatINR, formatPack, formatPhone } from '../../lib/format.js';

// The brand name comes from Admin > Site content (one setting). It is refreshed from the
// database just before an email is built (refreshEmailBrand in notifications.service).
const DEFAULT_BRAND = 'Bhilore';
let SITE_NAME = DEFAULT_BRAND;
export function setBrandName(name) {
  SITE_NAME = name?.trim() || DEFAULT_BRAND;
}

const escapeHtml = (value) =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

/** Simple, email-client-safe layout (inline styles are normal in email). */
function layout({ heading, intro, body = '', action, footer }) {
  const button = action
    ? `<p style="margin:24px 0"><a href="${escapeHtml(action.url)}" style="background:#1d4ed8;color:#ffffff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600;display:inline-block">${escapeHtml(action.label)}</a></p>`
    : '';
  return `<!doctype html><html><body style="margin:0;background:#f5f7fa;font-family:Arial,Helvetica,sans-serif;color:#111827">
<div style="max-width:640px;margin:0 auto;padding:24px">
<p style="font-size:18px;font-weight:700;color:#1d4ed8;margin:0 0 16px">${SITE_NAME}</p>
<div style="background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;padding:24px">
<h1 style="font-size:20px;margin:0 0 12px">${escapeHtml(heading)}</h1>
<p style="margin:0 0 16px;line-height:1.5">${escapeHtml(intro)}</p>
${body}${button}
</div>
<p style="font-size:12px;color:#6b7280;margin:16px 0 0;line-height:1.5">${escapeHtml(footer ?? `This email was sent by ${SITE_NAME}.`)}</p>
</div></body></html>`;
}

function itemLines(order) {
  return order.items.map((item) => {
    const pack = formatPack(item.packSize, item.packUnit, item.packagingType);
    const price =
      item.priceStatus === 'CONFIRMED' && item.unitPrice !== null
        ? `${formatINR(item.unitPrice)} per pack = ${formatINR(item.lineTotal)}`
        : 'Request a Quote';
    return {
      name: [item.productName, item.gradeName].filter(Boolean).join(' · '),
      detail: `${pack} · SKU ${item.variantSku}`,
      quantity: `${item.quantity} pack${item.quantity === 1 ? '' : 's'}`,
      price,
      item,
    };
  });
}

function totalsText(order) {
  const parts = [`Subtotal of priced items: ${formatINR(order.subtotal)} (excluding taxes)`];
  if (order.hasUnpricedItems) parts.push('Some items need a quote: our team will send the price.');
  return parts;
}

function itemsTableHtml(order, { showSource = false } = {}) {
  const rows = itemLines(order)
    .map(
      (line) => `<tr>
<td style="padding:8px;border-top:1px solid #e5e7eb"><strong>${escapeHtml(line.name)}</strong><br><span style="color:#6b7280;font-size:12px">${escapeHtml(line.detail)}${showSource ? ` · ${line.item.sourceType === 'OUR_COMPANY' ? 'Our company' : 'Partner'}` : ''}</span></td>
<td style="padding:8px;border-top:1px solid #e5e7eb;white-space:nowrap">${escapeHtml(line.quantity)}</td>
<td style="padding:8px;border-top:1px solid #e5e7eb">${escapeHtml(line.price)}</td>
</tr>`,
    )
    .join('');
  return `<table style="width:100%;border-collapse:collapse;font-size:14px;margin:8px 0 16px">
<tr style="text-align:left;color:#6b7280;font-size:12px"><th style="padding:8px">Product</th><th style="padding:8px">Quantity</th><th style="padding:8px">Price</th></tr>
${rows}</table>
${totalsText(order)
  .map((line) => `<p style="margin:0 0 6px">${escapeHtml(line)}</p>`)
  .join('')}`;
}

const addressText = (order) =>
  [
    order.contactName,
    order.addressLine1,
    order.addressLine2,
    `${order.city}, ${order.state} ${order.pincode}`,
    order.country,
  ].filter(Boolean);

// ---------------------------------------------------------------------
// Order request emails
// ---------------------------------------------------------------------

/** To the customer: "we received your request". */
export function orderReceivedCustomer(order) {
  const url = `${env.siteUrl}/account/orders/${order.orderNumber}`;
  const intro = `Thank you, ${order.contactName}. We received your order request ${order.orderNumber}. This is not a confirmed order yet: our team will contact you to confirm price, availability and delivery.`;
  const text = [
    `Order request ${order.orderNumber} received`,
    '',
    intro,
    '',
    ...itemLines(order).map(
      (line) => `- ${line.name}, ${line.detail}: ${line.quantity}, ${line.price}`,
    ),
    '',
    ...totalsText(order),
    '',
    'Delivery address:',
    ...addressText(order),
    '',
    `View your request: ${url}`,
  ].join('\n');
  const html = layout({
    heading: `Order request ${order.orderNumber} received`,
    intro,
    body: `${itemsTableHtml(order)}<p style="margin:16px 0 4px;font-weight:600">Delivery address</p><p style="margin:0;line-height:1.5">${addressText(order).map(escapeHtml).join('<br>')}</p>`,
    action: { label: 'View your request', url },
    footer: 'You receive this email because you sent an order request. Prices exclude taxes.',
  });
  return { subject: `We received your order request ${order.orderNumber}`, text, html };
}

/** To our team: "new order request" with everything needed to call the customer. */
export function newOrderAdmin(order) {
  const url = `${env.siteUrl}/admin/orders`;
  const contact = [
    `Name: ${order.contactName}`,
    `Company: ${order.companyName}`,
    `Email: ${order.email}`,
    `Mobile: ${formatPhone(order.phone)}`,
    `GSTIN: ${order.gstin ?? 'not given'}`,
  ];
  const intro = `New order request ${order.orderNumber} from ${order.companyName}, sent ${formatDateTimeIST(order.createdAt)}. Please contact the customer to confirm it.`;
  const text = [
    intro,
    '',
    ...contact,
    '',
    ...itemLines(order).map(
      (line) =>
        `- ${line.name}, ${line.detail}: ${line.quantity}, ${line.price} (${line.item.sourceType === 'OUR_COMPANY' ? 'Our company' : 'Partner'})`,
    ),
    '',
    ...totalsText(order),
    '',
    'Delivery address:',
    ...addressText(order),
    '',
    `Customer note: ${order.customerNote ?? '(none)'}`,
    '',
    `Admin Panel: ${url}`,
  ].join('\n');
  const html = layout({
    heading: `New order request ${order.orderNumber}`,
    intro,
    body: `<p style="margin:0 0 16px;line-height:1.6">${contact.map(escapeHtml).join('<br>')}</p>
${itemsTableHtml(order, { showSource: true })}
<p style="margin:16px 0 4px;font-weight:600">Delivery address</p><p style="margin:0;line-height:1.5">${addressText(order).map(escapeHtml).join('<br>')}</p>
<p style="margin:16px 0 4px;font-weight:600">Customer note</p><p style="margin:0;white-space:pre-line">${escapeHtml(order.customerNote ?? '(none)')}</p>`,
    action: { label: 'Open the Admin Panel', url },
    footer: `Internal email for the ${SITE_NAME} team. Do not forward to customers.`,
  });
  return {
    subject: `New order request ${order.orderNumber} · ${order.companyName}`,
    text,
    html,
    replyTo: order.email,
  };
}

/** To our team: the customer cancelled a pending request. */
export function orderCancelledAdmin(order) {
  const url = `${env.siteUrl}/admin/orders`;
  const intro = `${order.companyName} cancelled order request ${order.orderNumber}.`;
  const reason = order.cancelReason ?? '(no reason given)';
  const text = [intro, '', `Reason: ${reason}`, '', `Admin Panel: ${url}`].join('\n');
  const html = layout({
    heading: `Order request ${order.orderNumber} cancelled`,
    intro,
    body: `<p style="margin:0 0 4px;font-weight:600">Reason</p><p style="margin:0;white-space:pre-line">${escapeHtml(reason)}</p>`,
    action: { label: 'Open the Admin Panel', url },
    footer: `Internal email for the ${SITE_NAME} team.`,
  });
  return { subject: `Cancelled: order request ${order.orderNumber}`, text, html };
}

// ---------------------------------------------------------------------
// Account emails
// ---------------------------------------------------------------------

export function verifyEmail({ name, url, hours }) {
  const intro = `Hello ${name}, please confirm your email address. You need a confirmed email to send order requests.`;
  return {
    subject: `Confirm your email for ${SITE_NAME}`,
    text: `${intro}\n\nConfirm your email: ${url}\n\nThis link works for ${hours} hours. If you did not create an account, you can ignore this email.`,
    html: layout({
      heading: 'Confirm your email address',
      intro,
      action: { label: 'Confirm my email', url },
      footer: `This link works for ${hours} hours. If you did not create an account, you can ignore this email.`,
    }),
  };
}

export function passwordReset({ name, url, minutes }) {
  const intro = `Hello ${name}, we received a request to reset your password.`;
  return {
    subject: `Reset your ${SITE_NAME} password`,
    text: `${intro}\n\nChoose a new password: ${url}\n\nThis link works once, for ${minutes} minutes. If you did not ask for this, ignore this email: your password stays the same.`,
    html: layout({
      heading: 'Reset your password',
      intro,
      action: { label: 'Choose a new password', url },
      footer: `This link works once, for ${minutes} minutes. If you did not ask for this, ignore this email: your password stays the same.`,
    }),
  };
}

// ---------------------------------------------------------------------
// Enquiries (Contact page and "Ask about this product"), Phase 8
// ---------------------------------------------------------------------

function enquiryLines(enquiry) {
  return [
    ['Name', enquiry.name],
    ['Company', enquiry.companyName],
    ['Email', enquiry.email],
    ['Phone', enquiry.phone ? formatPhone(enquiry.phone) : null],
    ['Product', enquiry.productName],
  ].filter(([, value]) => value);
}

/** To our team: a new enquiry arrived. Reply-To is the sender, so "Reply" answers them. */
export function newEnquiryAdmin(enquiry) {
  const url = `${env.siteUrl}/admin/enquiries/${enquiry.id}`;
  const about = enquiry.productName ? ` about ${enquiry.productName}` : '';
  const intro = `${enquiry.name} sent an enquiry${about} on ${formatDateTimeIST(enquiry.createdAt)}.`;
  const lines = enquiryLines(enquiry);
  const text = [
    intro,
    '',
    ...lines.map(([label, value]) => `${label}: ${value}`),
    '',
    'Message:',
    enquiry.message,
    '',
    `Admin Panel: ${url}`,
  ].join('\n');
  const details = lines
    .map(
      ([label, value]) =>
        `<tr><td style="padding:4px 12px 4px 0;color:#6b7280">${escapeHtml(label)}</td><td style="padding:4px 0">${escapeHtml(value)}</td></tr>`,
    )
    .join('');
  const html = layout({
    heading: `New enquiry${about}`,
    intro,
    body: `<table style="border-collapse:collapse;margin:0 0 16px">${details}</table>
<p style="margin:0 0 4px;font-weight:600">Message</p>
<p style="margin:0;white-space:pre-line;line-height:1.5">${escapeHtml(enquiry.message)}</p>`,
    action: { label: 'Open in the Admin Panel', url },
    footer: `Internal email for the ${SITE_NAME} team. Reply to this email to answer ${enquiry.name}.`,
  });
  return {
    subject: `New enquiry${about} from ${enquiry.name}`,
    text,
    html,
    replyTo: enquiry.email,
  };
}

/** To the sender: we received your message (no promises about prices or stock). */
export function enquiryReceivedCustomer(enquiry) {
  const about = enquiry.productName ? ` about ${enquiry.productName}` : '';
  const intro = `Hello ${enquiry.name}, thank you for your enquiry${about}. Our team will reply to you by email or phone soon.`;
  const text = [intro, '', 'Your message:', enquiry.message, '', `${SITE_NAME}`].join('\n');
  const html = layout({
    heading: 'We received your enquiry',
    intro,
    body: `<p style="margin:0 0 4px;font-weight:600">Your message</p>
<p style="margin:0;white-space:pre-line;line-height:1.5;color:#374151">${escapeHtml(enquiry.message)}</p>`,
    footer: `You received this email because you sent an enquiry to ${SITE_NAME}. If this was not you, you can ignore it.`,
  });
  return { subject: `We received your enquiry${about}`, text, html };
}
