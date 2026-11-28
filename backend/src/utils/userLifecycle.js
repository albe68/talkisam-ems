const crypto = require('crypto');
const Admin = require('../models/Admin');
const Employee = require('../models/Employee');
const RefreshToken = require('../models/RefreshToken');
const User = require('../models/User');
const UserCredential = require('../models/UserCredential');
const env = require('../config/env');
const {
  hashToken,
  parseDurationMs,
  signAccessToken,
  signRefreshToken,
} = require('./jwt');

async function generateNextCode(Model, field, prefix) {
  const latest = await Model.findOne({ [field]: { $exists: true, $ne: null } })
    .sort({ createdAt: -1, _id: -1 })
    .select(field)
    .lean();

  let nextNum = 1;
  if (latest && latest[field]) {
    const match = String(latest[field]).match(/(\d+)$/);
    if (match) {
      nextNum = Number(match[1]) + 1;
    }
  }
  return `${prefix}-${String(nextNum).padStart(4, '0')}`;
}

async function loadProfileByRole(userId, roleName) {
  if (roleName === 'super_admin') {
    return Admin.findOne({ userId }).lean();
  }
  if (roleName === 'employee') {
    return Employee.findOne({ userId }).lean();
  }
  return null;
}

function formatAuthPayload(userDoc, profileDoc) {
  const roleDoc = userDoc.userRoleId;
  return {
    user: {
      id: userDoc._id,
      email: userDoc.email,
      userRoleId: roleDoc?._id || userDoc.userRoleId,
      role: roleDoc?.name || null,
      roleLabel: roleDoc?.label || null,
      status: userDoc.status,
      isInvited: userDoc.isInvited,
      lastLoginAt: userDoc.lastLoginAt,
      createdAt: userDoc.createdAt,
    },
    profile: profileDoc || null,
  };
}

async function issueTokenPair(userDoc, userAgent = '') {
  const roleName = userDoc.userRoleId?.name;
  const roleId = userDoc.userRoleId?._id || userDoc.userRoleId;
  const familyId = crypto.randomUUID();
  const jti = crypto.randomUUID();

  const accessToken = signAccessToken({
    userId: userDoc._id,
    userRoleId: roleId,
    role: roleName,
  });

  const refreshToken = signRefreshToken({
    userId: userDoc._id,
    familyId,
    jti,
  });

  await RefreshToken.create({
    userId: userDoc._id,
    tokenHash: hashToken(refreshToken),
    familyId,
    expiresAt: new Date(Date.now() + parseDurationMs(env.JWT_REFRESH_EXPIRES_IN)),
    userAgent: String(userAgent || '').slice(0, 255),
  });

  return { accessToken, refreshToken };
}

async function revokeAllUserRefreshTokens(userId) {
  await RefreshToken.updateMany(
    { userId, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
}

async function cascadeDeleteEmployee(employeeDoc) {
  const userId = employeeDoc.userId;
  await Promise.all([
    Employee.deleteOne({ _id: employeeDoc._id }),
    UserCredential.deleteOne({ userId }),
    RefreshToken.deleteMany({ userId }),
    User.deleteOne({ _id: userId }),
  ]);
}

module.exports = {
  generateNextCode,
  loadProfileByRole,
  formatAuthPayload,
  issueTokenPair,
  revokeAllUserRefreshTokens,
  cascadeDeleteEmployee,
};
