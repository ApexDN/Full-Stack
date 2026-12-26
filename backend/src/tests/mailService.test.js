import { jest } from '@jest/globals';
import { sendWithResendApi, sendMail, buildBrandedEmail } from '../services/mailService.js';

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

  test('buildBrandedEmail renders professional template with details + CTA', () => {
    const html = buildBrandedEmail({
      title: 'Your performance starts in 30 minutes',
      intro: 'Hello Singer, please be ready.',
      details: [{ label: 'Act', value: 'Opening <Band>' }, { label: 'Start time', value: '26 Dec 2026, 13:30' }],
      ctaLabel: 'Open Live Stage Console',
      ctaUrl: 'https://example.com/events/1/console'
    });
    expect(html).toContain('Marquee');
    expect(html).toContain('<img');
    expect(html).toContain('raw.githubusercontent.com/ApexDN/Full-Stack/main/frontend/public/stitch/login/logo.png');
    expect(html).not.toContain('Secure Role-Based Access');
    expect(html).toContain('Your performance starts in 30 minutes');
    expect(html).toContain('Opening &lt;Band&gt;');
    expect(html).toContain('https://example.com/events/1/console');
    expect(html).toContain('Open Live Stage Console');
  });

  test('sendMail still mocks in test env (no network)', async () => {
    const out = await sendMail({ to: 'a@b.com', subject: 'x', text: 'y' });
    expect(out.status).toBe('sent');
    expect(out.mock).toBe(true);
  });
});
