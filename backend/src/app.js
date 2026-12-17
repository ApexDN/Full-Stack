import express from 'express';
import cors from 'cors';
import routes from './routes/index.js';
import { fail } from './utils/response.js';

const app = express();
app.use(cors());
app.use(express.json());

app.get('/health', (_req, res) => res.json({ success: true, message: 'EMS API running' }));
app.use('/api', routes);

app.use((_req, res) => fail(res, 'Route not found', 404));
app.use((err, _req, res, _next) => {
  console.error(err);
  return fail(res, 'Internal server error', 500);
});

export default app;
