const path = require('path');
const dotenv = require('dotenv');

// Load backend/.env first, then fallback to repo-root .env without overriding existing env vars
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const nodeEnv = process.env.NODE_ENV || process.env.ENV || 'development';
const isProd = nodeEnv === 'production';

const rawClientUrl = process.env.CLIENT_URL || (isProd ? '' : 'http://localhost:5173');
const primaryClientUrl = (
  process.env.PRIMARY_CLIENT_URL ||
  String(rawClientUrl).split(',')[0].trim()
).replace(/\/+$/, '');

const env = {
  NODE_ENV: nodeEnv,
  PORT: Number(process.env.PORT) || 5000,
  DB_URL: process.env.DB_URL || (isProd ? '' : 'mongodb://localhost:27017/interview'),
  JWT_ACCESS_SECRET:
    process.env.JWT_ACCESS_SECRET ||
    (isProd ? '' : 'dev-access-secret-change-in-production-32chars'),
  JWT_REFRESH_SECRET:
    process.env.JWT_REFRESH_SECRET ||
    (isProd ? '' : 'dev-refresh-secret-change-in-production-32chars'),
  JWT_ACCESS_EXPIRES_IN: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  JWT_REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  CLIENT_URL: rawClientUrl,
  PRIMARY_CLIENT_URL: primaryClientUrl || 'http://localhost:5173',
  INVITE_EXPIRES_HOURS: Number(process.env.INVITE_EXPIRES_HOURS) || 72,
  AUTH_RATE_LIMIT_MAX: Number(process.env.AUTH_RATE_LIMIT_MAX) || 40,
  SUPER_ADMIN_EMAIL: process.env.SUPER_ADMIN_EMAIL || 'superadmin@company.com',
  SUPER_ADMIN_PASSWORD: process.env.SUPER_ADMIN_PASSWORD || 'SuperAdmin@123',
  SUPER_ADMIN_NAME: process.env.SUPER_ADMIN_NAME || 'System Super Admin',
};

if (isProd) {
  const required = ['DB_URL', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET', 'CLIENT_URL'];
  for (const key of required) {
    if (!env[key]) {
      throw new Error(`Missing required production environment variable: ${key}`);
    }
  }
}

module.exports = env;
