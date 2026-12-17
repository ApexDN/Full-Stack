import app from './app.js';
import { connectDB } from './config/db.js';
import { config } from './config/env.js';
import { startScheduler } from './services/scheduler.js';

connectDB()
  .then(() => {
    app.listen(config.port, () => {
      console.log(`EMS API running on port ${config.port}`);
      if (config.nodeEnv !== 'test') startScheduler();
    });
  })
  .catch((err) => {
    console.error('MongoDB connection failed:', err.message);
    process.exit(1);
  });
