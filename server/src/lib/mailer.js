// Sending email through SMTP (Nodemailer). Locally: Gmail with an app password.
// In production: any SMTP service, set through the same SMTP_* variables.
//
// `mailer` is one object so tests can replace `send` with a fake: tests and browser
// tests never send real email.
import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

let transport = null;

function getTransport() {
  transport ??= nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE, // true = TLS from the start (port 465)
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 30_000,
  });
  return transport;
}

export class EmailNotConfiguredError extends Error {
  constructor() {
    super('Email is not set up (SMTP_HOST, SMTP_USER, SMTP_PASS and MAIL_FROM in server/.env).');
    this.name = 'EmailNotConfiguredError';
  }
}

export const mailer = {
  isConfigured: () => env.isEmailConfigured,

  /** Sends one email. Throws when SMTP is not set up or the SMTP server refuses it. */
  async send({ to, subject, text, html, replyTo }) {
    if (!env.isEmailConfigured) throw new EmailNotConfiguredError();
    const info = await getTransport().sendMail({
      from: env.MAIL_FROM,
      to,
      subject,
      text,
      html,
      replyTo,
    });
    return { messageId: info.messageId };
  },
};
