import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { User } from '../models/User.js';
import { StageCue } from '../models/StageCue.js';

const DEMO_EVENT_ID = '665a1f2b8c9d4e0012345001';
const DEMO_EMAIL = 'organizer.demo@eventflow.test';
const DEMO_PASSWORD = 'Demo1234';

async function main() {
  await connectDB();

  let user = await User.findOne({ email: DEMO_EMAIL });
  if (!user) {
    user = await User.create({
      name: 'Demo Organizer',
      email: DEMO_EMAIL,
      password: DEMO_PASSWORD,
      role: 'organizer'
    });
  } else if (user.role !== 'organizer') {
    user.role = 'organizer';
    await user.save();
  }

  const now = Date.now();
  const at = (min) => new Date(now + min * 60000);

  await StageCue.deleteMany({ eventId: DEMO_EVENT_ID });
  await StageCue.insertMany([
    {
      eventId: DEMO_EVENT_ID,
      title: 'Doors Open Jazz Set',
      performerName: 'Demo Jazz Quartet',
      performerEmail: 'demo-performer@eventflow.test',
      startTime: at(-5),
      durationMin: 45,
      responsible: 'Stage Lead',
      status: 'In Progress'
    },
    {
      eventId: DEMO_EVENT_ID,
      title: 'Keynote Welcome',
      performerName: 'Demo MC',
      performerEmail: 'demo-mc@eventflow.test',
      startTime: at(20),
      durationMin: 10,
      responsible: 'Stage Lead',
      status: 'Scheduled'
    },
    {
      eventId: DEMO_EVENT_ID,
      title: 'DJ Demo Set',
      performerName: 'DJ Demo',
      performerEmail: 'demo-dj@eventflow.test',
      startTime: at(90),
      durationMin: 15,
      responsible: 'Sound Desk',
      status: 'Scheduled'
    }
  ]);

  console.log('Demo seed ready');
  console.log(`Organizer email: ${DEMO_EMAIL}`);
  console.log(`Organizer password: ${DEMO_PASSWORD}`);
  console.log(`Demo event ID: ${DEMO_EVENT_ID}`);
  console.log('Cues: 3');
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error(err.message);
  try { await mongoose.disconnect(); } catch { void 0; }
  process.exit(1);
});
