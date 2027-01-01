// Email notifications with a log row for every attempt (business rule 5).
//
// Order flow: the order is saved FIRST (its own transaction). Only then are notification
// rows created (status PENDING) and the emails sent in the background. Whatever happens
// to the email (SMTP down, wrong password, no internet), the order already exists, and the
// row shows FAILED with the reason, so Admin can see it and retry (Phase 7).
import { env } from '../../config/env.js';
import { mailer } from '../../lib/mailer.js';
import { prisma } from '../../lib/prisma.js';
import { getBrandName } from '../site/site.service.js';
import * as templates from './templates.js';

const ORDER_TEMPLATES = {
  ORDER_REQUEST_CUSTOMER: templates.orderReceivedCustomer,
  ORDER_REQUEST_ADMIN: templates.newOrderAdmin,
  ORDER_CANCELLED_ADMIN: templates.orderCancelledAdmin,
};
const ENQUIRY_TEMPLATES = {
  ENQUIRY_ADMIN: templates.newEnquiryAdmin,
  ENQUIRY_CUSTOMER: templates.enquiryReceivedCustomer,
};
const ADMIN_TYPES = new Set(['ORDER_REQUEST_ADMIN', 'ORDER_CANCELLED_ADMIN', 'ENQUIRY_ADMIN']);
export const NO_ADMIN_RECIPIENT = '(ADMIN_NOTIFY_EMAIL not set)';

/**
 * Order and enquiry emails are rebuilt from the saved record, so they can be sent again
 * (Admin retry).
 */
export const RETRYABLE_TYPES = Object.freeze([
  ...Object.keys(ORDER_TEMPLATES),
  ...Object.keys(ENQUIRY_TEMPLATES),
]);
/** Team emails go to ADMIN_NOTIFY_EMAIL. */
export const isTeamEmail = (type) => ADMIN_TYPES.has(type);

/** Loads the current brand name into the email templates (Admin can change it any time). */
export async function refreshEmailBrand() {
  try {
    templates.setBrandName(await getBrandName());
  } catch {
    // Keep the last known name: a missing brand must never stop an email
  }
}

function teamRecipients() {
  return env.ADMIN_NOTIFY_EMAIL.length ? env.ADMIN_NOTIFY_EMAIL : [NO_ADMIN_RECIPIENT];
}

async function failNoTeamAddress(logId) {
  await prisma.notificationLog.update({
    where: { id: logId },
    data: {
      status: 'FAILED',
      attempts: { increment: 1 },
      lastError: 'No team email address: set ADMIN_NOTIFY_EMAIL in server/.env',
    },
  });
  return false;
}

// Background sends still running. Tests wait for them with whenIdle().
const running = new Set();

function inBackground(task) {
  const promise = task().catch((error) => {
    console.error('[notifications] unexpected error:', error);
  });
  running.add(promise);
  promise.finally(() => running.delete(promise));
}

/** Resolves when every background send has finished (used by tests and shutdown). */
export async function whenIdle() {
  while (running.size) await Promise.allSettled([...running]);
}

function errorText(error) {
  return String(error?.message ?? error).slice(0, 500);
}

async function attempt(logId, content) {
  try {
    if (!mailer.isConfigured() && env.isDevelopment) {
      // Local work without SMTP: show the email in the terminal (it may contain a link)
      console.info(
        `\n[email not sent: SMTP not set up] To: ${content.to}\n${content.subject}\n${content.text}\n`,
      );
    }
    await mailer.send(content);
    await prisma.notificationLog.update({
      where: { id: logId },
      data: { status: 'SENT', attempts: { increment: 1 }, sentAt: new Date(), lastError: null },
    });
    return true;
  } catch (error) {
    await prisma.notificationLog.update({
      where: { id: logId },
      data: { status: 'FAILED', attempts: { increment: 1 }, lastError: errorText(error) },
    });
    return false;
  }
}

const ORDER_FOR_EMAIL = { items: { orderBy: { id: 'asc' } } };

/**
 * Sends (or re-sends) one ORDER notification from its log row. The email is built from the
 * saved order, so a retry later sends the same content. Returns true when sent.
 */
export async function deliverOrderNotification(logId) {
  const log = await prisma.notificationLog.findUnique({
    where: { id: logId },
    include: { order: { include: ORDER_FOR_EMAIL } },
  });
  if (!log?.order || !ORDER_TEMPLATES[log.type]) return false;
  if (log.recipient === NO_ADMIN_RECIPIENT) return failNoTeamAddress(logId);
  await refreshEmailBrand();
  const content = ORDER_TEMPLATES[log.type](log.order);
  return attempt(logId, { to: log.recipient, ...content });
}

/**
 * Creates the log rows for an order event and sends them in the background.
 * Call AFTER the order transaction has committed. Never throws for email problems.
 *   queueOrderNotifications(order, ['ORDER_REQUEST_CUSTOMER', 'ORDER_REQUEST_ADMIN'])
 */
export async function queueOrderNotifications(order, types) {
  const rows = types.flatMap((type) => {
    if (!ADMIN_TYPES.has(type)) return [{ type, recipient: order.email }];
    return teamRecipients().map((recipient) => ({ type, recipient }));
  });
  const logs = await prisma.notificationLog.createManyAndReturn({
    data: rows.map((row) => ({ ...row, orderId: order.id, channel: 'EMAIL' })),
    select: { id: true },
  });
  inBackground(async () => {
    for (const log of logs) await deliverOrderNotification(log.id);
  });
  return logs.length;
}

/** Sends (or re-sends) one ENQUIRY notification from its log row. Returns true when sent. */
export async function deliverEnquiryNotification(logId) {
  const log = await prisma.notificationLog.findUnique({
    where: { id: logId },
    include: { enquiry: true },
  });
  if (!log?.enquiry || !ENQUIRY_TEMPLATES[log.type]) return false;
  if (log.recipient === NO_ADMIN_RECIPIENT) return failNoTeamAddress(logId);
  await refreshEmailBrand();
  const content = ENQUIRY_TEMPLATES[log.type](log.enquiry);
  return attempt(logId, { to: log.recipient, ...content });
}

/** Sends any retryable notification (order or enquiry) from its log row. */
export function deliverNotification(logId, type) {
  return ENQUIRY_TEMPLATES[type]
    ? deliverEnquiryNotification(logId)
    : deliverOrderNotification(logId);
}

/**
 * After an enquiry is saved: one email to the team, one confirmation to the sender.
 * Never throws for email problems (the enquiry is already saved and visible to Admin).
 */
export async function queueEnquiryNotifications(enquiry) {
  const rows = [
    ...teamRecipients().map((recipient) => ({ type: 'ENQUIRY_ADMIN', recipient })),
    { type: 'ENQUIRY_CUSTOMER', recipient: enquiry.email },
  ];
  const logs = await prisma.notificationLog.createManyAndReturn({
    data: rows.map((row) => ({ ...row, enquiryId: enquiry.id, channel: 'EMAIL' })),
    select: { id: true },
  });
  inBackground(async () => {
    for (const log of logs) await deliverEnquiryNotification(log.id);
  });
  return logs.length;
}

/**
 * Account emails (confirm email, reset password). Their links contain a one-time secret
 * that is never stored, so they cannot be retried from the log: the user asks for a new
 * link instead. The log row still records whether sending worked.
 * Sent in the background; with `wait: true` it waits and returns whether it was sent.
 */
export async function queueAccountEmail({ type, to, content, wait = false }) {
  const log = await prisma.notificationLog.create({
    data: { type, channel: 'EMAIL', recipient: to },
    select: { id: true },
  });
  if (wait) return attempt(log.id, { to, ...content });
  inBackground(() => attempt(log.id, { to, ...content }));
  return true;
}
