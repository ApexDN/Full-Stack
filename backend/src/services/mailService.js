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

// Send via Resend HTTP API (HTTPS — works on serverless/Vercel where SMTP
// often times out). Exported for tests; sendMail() routes here when a key is set.
export async function sendWithResendApi({ to, subject, text, html, attachments }) {
  const payload = {
    from: config.mailFrom || 'EventFlow EMS <no-reply@eventflow.test>',
    to: [to],
    subject,
    ...(text ? { text } : {}),
    ...(html ? { html } : {}),
    ...(attachments?.length ? {
      attachments: attachments.map((a) => ({
        filename: a.filename,
        content: Buffer.isBuffer(a.content) ? a.content.toString('base64') : String(a.content || '')
      }))
    } : {})
  };
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.resendApiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`Resend API failed (${res.status}): ${body.message || res.statusText}`);
  }
  return { status: 'sent', id: body.id || null };
}

export async function sendMail({ to, subject, text, html, attachments }) {
  if (!to) return { status: 'skipped', reason: 'no recipient' };
  if (config.nodeEnv === 'test' || config.mailMock === 'true') {
    console.log(`[MAIL MOCK] to=${to} subject=${subject} attachments=${attachments?.length || 0}`);
    return { status: 'sent', mock: true };
  }
  if (config.resendApiKey) {
    return sendWithResendApi({ to, subject, text, html, attachments });
  }
  await getTransporter().sendMail({
    from: config.mailFrom || 'EventFlow EMS <no-reply@eventflow.test>',
    to,
    subject,
    text,
    ...(html ? { html } : {}),
    ...(attachments?.length ? { attachments } : {})
  });
  return { status: 'sent' };
}
