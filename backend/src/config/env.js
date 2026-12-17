import dotenv from 'dotenv';
dotenv.config();

export const config = {
  port: process.env.PORT || 5000,
  mongoUri: process.env.MONGO_URI || 'mongodb://localhost:27017/eventflow_ems',
  jwtSecret: process.env.JWT_SECRET || 'dev_secret_change_me',
  jwtExpires: process.env.JWT_EXPIRES || '7d',
  nodeEnv: process.env.NODE_ENV || 'development',
  mailHost: process.env.MAIL_HOST || 'smtp.ethereal.email',
  mailPort: process.env.MAIL_PORT || 587,
  mailUser: process.env.MAIL_USER || '',
  mailPass: process.env.MAIL_PASS || '',
  mailFrom: process.env.MAIL_FROM || 'EventFlow EMS <no-reply@eventflow.test>',
  mailMock: process.env.MAIL_MOCK || 'true',
  clockOffsetMin: Number(process.env.CLOCK_OFFSET_MIN || 0)
};
