import crypto from 'node:crypto';
import QRCode from 'qrcode';
import { config } from '../config/env.js';

// HMAC signature: only someone with QR_SECRET can make a valid one
const sign = (ticketId, eventId) =>
  crypto.createHmac('sha256', config.qrSecret || config.jwtSecret)
    .update(`${ticketId}|${eventId}`)
    .digest('hex')
    .slice(0, 32);

// Text stored inside the QR: EF.<ticketId>.<eventId>.<signature>
export function buildQrPayload(ticket) {
  const ticketId = String(ticket._id);
  const eventId = String(ticket.eventId);
  return `EF.${ticketId}.${eventId}.${sign(ticketId, eventId)}`;
}

// Returns { ticketId, eventId } if the QR is genuine, otherwise null
export function verifyQrPayload(payload) {
  const parts = String(payload || '').trim().split('.');
  if (parts.length !== 4 || parts[0] !== 'EF') return null;
  const [, ticketId, eventId, signature] = parts;
  const expected = sign(ticketId, eventId);
  if (signature.length !== expected.length) return null;
  const valid = crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  return valid ? { ticketId, eventId } : null;
}

// PNG image of the QR as a data URL (works directly in <img src>)
export function makeQrImage(payload) {
  return QRCode.toDataURL(payload, { width: 240, margin: 1 });
}