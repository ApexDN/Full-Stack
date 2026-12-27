// Creates (or checks) the demo event that demoCues.js expects.
//   npm run seed:event -- --check      read-only report, changes nothing
//   npm run seed:event                 create whatever is missing
//   npm run seed:event -- --fix-owner  also move the demo event to the demo organizer
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { User } from '../models/User.js';
import { Event } from '../models/Event.js';
import { Hotel } from '../models/Hotel.js';
import { Menu } from '../models/Menu.js';
import { TicketTier } from '../models/TicketTier.js';

const EVENT_ID = '665a1f2b8c9d4e0012345001';
const EMAIL = 'organizer.demo@eventflow.test';
const HOTEL_ADMIN = process.env.DEMO_HOTEL_ADMIN_EMAIL || 'hotel.admin.demo@eventflow.test';
const GUESTS = 150;

const check = process.argv.includes('--check');
const fixOwner = process.argv.includes('--fix-owner');

async function main() {
  await connectDB();
  const { host, name } = mongoose.connection;
  console.log(`Database: ${name} on ${host}`);

  let user = await User.findOne({ email: EMAIL });
  let event = await Event.findById(EVENT_ID);
  console.log(`Demo organizer: ${user ? `found (${user._id}, role ${user.role})` : 'MISSING'}`);
  console.log(`Demo event: ${event ? `found (organizerId ${event.organizerId})` : 'MISSING'}`);
  if (user && event) {
    console.log(`Owner matches: ${String(event.organizerId) === String(user._id) ? 'yes' : 'NO'}`);
  }
  if (check) return;

  if (!user) {
    user = await User.create({ name: 'Demo Organizer', email: EMAIL, password: 'Demo1234', role: 'organizer' });
    console.log('Created demo organizer (password Demo1234)');
  } else if (user.role !== 'organizer') {
    user.role = 'organizer';
    await user.save();
  }

  let admin = await User.findOne({ email: HOTEL_ADMIN });
  if (!admin) {
    // A fresh database (such as a new Docker volume) has no hotel yet
    admin = await User.create({ name: 'Demo Hotel Admin', email: HOTEL_ADMIN, password: 'Demo1234', role: 'hotel_admin' });
    const created = await Hotel.create({
      name: 'Demo Hotel', location: 'Colombo', contact: '0112345678', createdBy: admin._id, ownerId: admin._id,
      halls: [{ name: 'Skyline Ballroom', capacity: 500 }]
    });
    admin.hotelId = created._id;
    await admin.save();
    console.log(`Created demo hotel and hotel admin ${HOTEL_ADMIN} (password Demo1234)`);
  }
  const hotel = admin.role === 'hotel_admin' && admin.hotelId ? await Hotel.findById(admin.hotelId) : null;
  const hall = hotel?.halls.find((h) => h.capacity >= GUESTS);
  const menu = hotel ? await Menu.findOne({ hotelId: hotel._id }) : null;
  const venue = hotel
    ? { venueId: hotel._id, hallId: hall?._id ?? null, menuId: menu?._id ?? null }
    : {};
  if (!hotel) console.log(`No hotel found for ${HOTEL_ADMIN}: the event gets no venue for now`);

  if (!event) {
    const today = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);
    event = await Event.create({
      _id: EVENT_ID,
      title: 'EventFlow Demo Night',
      description: 'Demo event for the stage console and event report',
      category: 'Concert',
      date: today,
      startTime: '18:00',
      endTime: '23:00',
      guestCount: GUESTS,
      organizerId: user._id,
      status: hotel ? 'published' : 'draft',
      ...venue
    });
    console.log(`Created demo event (${event.status})`);
  } else {
    if (String(event.organizerId) !== String(user._id)) {
      if (!fixOwner) {
        console.log('The event belongs to someone else. Nothing changed. Rerun with --fix-owner to move it.');
        return;
      }
      // organizerId is immutable in the model, so this is a deliberate direct update
      await Event.collection.updateOne({ _id: event._id }, { $set: { organizerId: user._id } });
      event = await Event.findById(EVENT_ID);
      console.log('Moved demo event to the demo organizer');
    }
    if (!event.venueId && hotel && event.status === 'draft') {
      event.set({ ...venue, guestCount: event.guestCount || GUESTS, status: 'published' });
      await event.save();
      console.log('Linked demo event to the demo hotel and published it');
    }
  }

  if (!(await TicketTier.exists({ eventId: event._id }))) {
    await TicketTier.create({
      eventId: event._id, name: 'General', price: 2500, quantity: 100,
      promoCodes: [{ code: 'DEMO10', discountPercent: 10 }]
    });
    console.log('Added "General" ticket tier: LKR 2500, promo code DEMO10, nothing sold');
  }
  console.log(`Ready: /events/${EVENT_ID}/report`);
}

main()
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
