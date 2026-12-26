import { jest } from '@jest/globals';
import { sendWithResendApi, sendMail } from '../services/mailService.js';

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
  jest.restoreAllMocks();
});

describe('Resend API mail provider', () => {
  test('sendWithResendApi posts to Resend and returns id', async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ id: 're_123' })
    });

    const out = await sendWithResendApi({
      to: 'singer@example.com',
      subject: 'Reminder',
      text: 'Starts in 30 minutes'
    });

    expect(out).toEqual({ status: 'sent', id: 're_123' });
    const [url, opts] = globalThis.fetch.mock.calls[0];
    expect(url).toBe('https://api.resend.com/emails');
    const body = JSON.parse(opts.body);
    expect(body.to).toEqual(['singer@example.com']);
    expect(body.subject).toBe('Reminder');
    expect(body.text).toMatch(/30 minutes/);
  });

  test('sendWithResendApi throws on API error', async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 403,
      statusText: 'Forbidden',
      json: async () => ({ message: 'domain not verified' })
    });

    await expect(sendWithResendApi({ to: 'a@b.com', subject: 'x', text: 'y' }))
      .rejects.toThrow(/domain not verified/);
  });

  test('sendMail still mocks in test env (no network)', async () => {
    const out = await sendMail({ to: 'a@b.com', subject: 'x', text: 'y' });
    expect(out.status).toBe('sent');
    expect(out.mock).toBe(true);
  });
});
