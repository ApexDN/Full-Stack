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

const escapeHtml = (v) => String(v ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

// Professional branded HTML email (inline styles — email clients strip <style>).
// Always pair with a plain-text version in sendMail() for clients that block HTML.
const DEFAULT_LOGO_URL = 'https://raw.githubusercontent.com/ApexDN/Full-Stack/main/frontend/public/stitch/login/logo.png';

export function buildBrandedEmail({ title, intro, details = [], ctaLabel, ctaUrl, footerNote, logoUrl = DEFAULT_LOGO_URL }) {
  const rows = details.map(({ label, value }) => `
    <tr>
      <td style="padding:10px 16px;color:#968ea2;font-size:13px;border-bottom:1px solid #2c2833;">${escapeHtml(label)}</td>
      <td style="padding:10px 16px;color:#e8dfEE;font-size:14px;font-weight:600;border-bottom:1px solid #2c2833;">${escapeHtml(value)}</td>
    </tr>`).join('');

  const cta = ctaLabel && ctaUrl ? `
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px auto 4px;">
      <tr><td style="border-radius:999px;background:#c5fe32;">
        <a href="${escapeHtml(ctaUrl)}" target="_blank" style="display:inline-block;padding:13px 28px;border-radius:999px;background-color:#c5fe32;background-image:linear-gradient(90deg,#e8ff8a 0%,#c5fe32 50%,#e8ff8a 100%);color:#263500;font-family:Arial,sans-serif;font-size:14px;font-weight:700;text-decoration:none;">${escapeHtml(ctaLabel)}</a>
      </td></tr>
    </table>` : '';

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background-color:#100d16;font-family:Arial,'Helvetica Neue',sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#100d16;padding:32px 16px;">
    <tr><td align="center">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background-color:#1e1a24;border:1px solid #4a4455;border-radius:8px;overflow:hidden;">
        <tr><td style="padding:28px 32px 8px;">
          <table role="presentation" cellpadding="0" cellspacing="0"><tr>
            <td style="padding-right:12px;vertical-align:middle;"><img src="${escapeHtml(logoUrl)}" width="40" height="40" alt="Marquee" style="display:block;border:0;border-radius:8px;"></td>
            <td style="vertical-align:middle;font-family:Georgia,'Times New Roman',serif;font-size:26px;font-weight:700;color:#e8dfEE;letter-spacing:.2px;">Marquee</td>
          </tr></table>
        </td></tr>
        <tr><td style="padding:16px 32px 0;">
          <h1 style="margin:0 0 10px;font-size:24px;line-height:32px;color:#e8dfEE;font-weight:700;">${escapeHtml(title)}</h1>
          <p style="margin:0;color:#ccc3d8;font-size:15px;line-height:23px;">${escapeHtml(intro)}</p>
        </td></tr>
        ${rows ? `<tr><td style="padding:20px 32px 0;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#15121b;border:1px solid #37333d;border-radius:8px;">${rows}</table>
        </td></tr>` : ''}
        <tr><td align="center" style="padding:0 32px;">${cta}</td></tr>
        <tr><td style="padding:26px 32px 30px;">
          <p style="margin:0;color:#968ea2;font-size:12px;line-height:18px;">${escapeHtml(footerNote || 'You received this email because you are part of an EventFlow event. Please do not reply to this automated message.')}</p>
          <p style="margin:10px 0 0;color:#6f6782;font-size:12px;">&copy; 2026 Marquee Event Systems</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

export function formatEmailDateTime(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value ?? '');
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
  }).format(d);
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
