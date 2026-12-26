import dotenv from 'dotenv';

dotenv.config();

const isTestRuntime =
  process.env.NODE_ENV === 'test' ||
  Boolean(process.env.JEST_WORKER_ID) ||
  process.argv.some((arg) => arg.includes('jest'));

const nodeEnv = process.env.NODE_ENV || (isTestRuntime ? 'test' : 'development');

function required(name, value, { allowTestFallback = false, testFallback = '' } = {}) {
  if (value && String(value).trim() !== '') return String(value).trim();
  if (allowTestFallback && isTestRuntime) return testFallback;
  throw new Error(`Missing required environment variable: ${name}`);
}

function optional(name, fallback = '') {
  const value = process.env[name];
  if (value === undefined || value === null || String(value).trim() === '') return fallback;
  return String(value).trim();
}

function parsePort(value, fallback) {
  const raw = value ?? String(fallback);
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid PORT value: ${raw}`);
  }
  return port;
}

function parseInteger(name, value, fallback) {
  const raw = value ?? String(fallback);
  if (String(raw).trim() === '') return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || !Number.isInteger(parsed)) {
    throw new Error(`Invalid ${name} value: ${raw}`);
  }
  return parsed;
}

const jwtSecret = required('JWT_SECRET', process.env.JWT_SECRET, {
  allowTestFallback: true,
  testFallback: 'test_jwt_secret_do_not_use_in_production',
});
if (!isTestRuntime && jwtSecret === 'change_this_secret_in_production') {
  throw new Error('JWT_SECRET must be changed from the placeholder value.');
}

const mongoUri = required('MONGO_URI', process.env.MONGO_URI, {
  allowTestFallback: true,
  testFallback: 'mongodb://127.0.0.1:27017/eventflow_ems_test',
});
if (!isTestRuntime && mongoUri.includes('MONGODB_URI_REQUIRED')) {
  throw new Error('MONGO_URI is still set to the placeholder. Provide a real MongoDB connection string in backend/.env.');
}

export const config = {
  port: parsePort(process.env.PORT, 5000),
  mongoUri,
  jwtSecret,
  jwtExpires: optional('JWT_EXPIRES', '7d'),
  nodeEnv,
  mailHost: optional('MAIL_HOST', 'smtp.ethereal.email'),
  mailPort: parseInteger('MAIL_PORT', process.env.MAIL_PORT, 587),
  mailUser: optional('MAIL_USER', ''),
  mailPass: optional('MAIL_PASS', ''),
  mailFrom: optional('MAIL_FROM', 'EventFlow EMS <no-reply@eventflow.test>'),
  mailMock: optional('MAIL_MOCK', 'true'),
  resendApiKey: optional('RESEND_API_KEY', ''),
  clockOffsetMin: parseInteger('CLOCK_OFFSET_MIN', process.env.CLOCK_OFFSET_MIN, 0),
  qrSecret: optional('QR_SECRET', jwtSecret),
};
