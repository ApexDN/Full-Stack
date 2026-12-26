import { jest } from '@jest/globals';

const sendMail = jest.fn().mockResolvedValue({ status: 'sent' });
jest.unstable_mockModule('../services/mailService.js', () => ({
  sendMail,
  getTransporter: jest.fn(),
  buildBrandedEmail: jest.fn(() => '<html>mock</html>'),
  formatEmailDateTime: jest.fn((v) => String(v))
}));

let notifyHotelAdminsOfLayout;
let Hotel;
let User;
let Event;

beforeAll(async () => {
  ({ Hotel } = await import('../models/Hotel.js'));
  ({ User } = await import('../models/User.js'));
  ({ Event } = await import('../models/Event.js'));
  ({ notifyHotelAdminsOfLayout } = await import('../services/layoutSentMailService.js'));
});

beforeEach(() => {
  sendMail.mockClear();
});

afterEach(() => jest.restoreAllMocks());

describe('layout.sent email notification', () => {
  test('emails active hotel admins for the venue', async () => {
    jest.spyOn(Hotel, 'findById').mockReturnValue({ select: async () => ({ _id: 'h1', name: 'Grand Hall', ownerId: 'o1' }) });
    jest.spyOn(Event, 'findById').mockReturnValue({ select: async () => ({ _id: 'e1', title: 'Gala Night', date: new Date('2026-12-25') }) });
    jest.spyOn(User, 'find').mockReturnValue({ select: async () => [{ email: 'admin1@hotel.test', name: 'A' }, { email: 'admin2@hotel.test', name: 'B' }] });

    const out = await notifyHotelAdminsOfLayout({ eventId: 'e1', venueId: 'h1', data: { items: [{ id: 1 }, { id: 2 }] } });

    expect(out.status).toBe('sent');
    expect(out.recipients).toBe(2);
    expect(sendMail).toHaveBeenCalledTimes(2);
    expect(sendMail.mock.calls[0][0].to).toBe('admin1@hotel.test');
    expect(sendMail.mock.calls[0][0].subject).toMatch(/Gala Night/);
    expect(sendMail.mock.calls[0][0].text).toMatch(/Grand Hall/);
  });

  test('skips when venue has no hotel admin recipients', async () => {
    jest.spyOn(Hotel, 'findById').mockReturnValue({ select: async () => ({ _id: 'h1', name: 'Grand Hall', ownerId: null }) });
    jest.spyOn(Event, 'findById').mockReturnValue({ select: async () => null });
    jest.spyOn(User, 'find').mockReturnValue({ select: async () => [] });
    jest.spyOn(User, 'findOne').mockReturnValue({ select: async () => null });

    const out = await notifyHotelAdminsOfLayout({ eventId: 'e1', venueId: 'h1', data: { items: [] } });

    expect(out.status).toBe('skipped');
    expect(sendMail).not.toHaveBeenCalled();
  });

  test('skips when payload has no venue', async () => {
    const out = await notifyHotelAdminsOfLayout({ eventId: 'e1' });
    expect(out.status).toBe('skipped');
    expect(sendMail).not.toHaveBeenCalled();
  });
});
