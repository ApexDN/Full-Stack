import nodemailer from 'nodemailer';
import { config } from '../config/env.js';

let transporter;

export function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: config.mailHost || 'smtp.ethereal.email',
      port: Number(config.mailPort || 587),
      secure: false,
      auth: config.mailUser ? { user: config.mailUser, pass: config.mailPass } : undefined
    });
  }
  return transporter;
}

export async function sendMail({ to, subject, text }) {
  if (!to) return { status: 'skipped', reason: 'no recipient' };
  if (config.nodeEnv === 'test' || config.mailMock === 'true') {
    console.log(`[MAIL MOCK] to=${to} subject=${subject}`);
    return { status: 'sent', mock: true };
  }
  await getTransporter().sendMail({
    from: config.mailFrom || 'EventFlow EMS <no-reply@eventflow.test>',
    to, subject, text
  });
  return { status: 'sent' };
}
