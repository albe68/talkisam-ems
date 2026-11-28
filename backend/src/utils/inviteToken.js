const crypto = require('crypto');
const env = require('../config/env');
const { hashToken } = require('./jwt');

const INVITE_TTL_MS = env.INVITE_EXPIRES_HOURS * 60 * 60 * 1000;

function generateInviteToken() {
  const rawToken = crypto.randomBytes(32).toString('hex');
  return {
    rawToken,
    tokenHash: hashToken(rawToken),
    expiresAt: new Date(Date.now() + INVITE_TTL_MS),
  };
}

module.exports = { generateInviteToken, INVITE_TTL_MS };
