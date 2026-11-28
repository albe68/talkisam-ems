const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const env = require('../config/env');
const RefreshToken = require('../models/RefreshToken');
const User = require('../models/User');
const UserCredential = require('../models/UserCredential');
const AppError = require('../utils/AppError');
const { normalizeAndValidateEmail } = require('../utils/validators');
const {
  hashToken,
  parseDurationMs,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} = require('../utils/jwt');
const {
  formatAuthPayload,
  issueTokenPair,
  loadProfileByRole,
  revokeAllUserRefreshTokens,
} = require('../utils/userLifecycle');

async function login(req, res, next) {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return next(new AppError(400, 'Email and password are required.', 'MISSING_CREDENTIALS'));
    }

    const normalizedEmail = normalizeAndValidateEmail(email);
    const user = await User.findOne({ email: normalizedEmail }).populate('userRoleId');

    if (!user || (user.userRoleId?.name === 'employee' && !user.isInvited)) {
      return next(
        new AppError(
          403,
          'Access denied. Only employees invited by a Super Admin can log in.',
          'NOT_INVITED'
        )
      );
    }

    if (user.status === 'INVITED') {
      return next(
        new AppError(
          403,
          'Your invitation is pending activation. Please open your invite link to set a password.',
          'INVITE_PENDING'
        )
      );
    }

    if (user.status === 'SUSPENDED') {
      return next(
        new AppError(
          403,
          'Your account has been suspended. Please contact a Super Admin.',
          'ACCOUNT_SUSPENDED'
        )
      );
    }

    const credential = await UserCredential.findOne({ userId: user._id });
    if (!credential || !credential.passwordHash) {
      return next(new AppError(401, 'Invalid email or password.', 'INVALID_CREDENTIALS'));
    }

    const isMatch = await bcrypt.compare(String(password), credential.passwordHash);
    if (!isMatch) {
      return next(new AppError(401, 'Invalid email or password.', 'INVALID_CREDENTIALS'));
    }

    user.lastLoginAt = new Date();
    await user.save();

    const profile = await loadProfileByRole(user._id, user.userRoleId.name);
    const { accessToken, refreshToken } = await issueTokenPair(user, req.headers['user-agent']);

    return res.status(200).json({
      ok: true,
      accessToken,
      refreshToken,
      ...formatAuthPayload(user, profile),
    });
  } catch (err) {
    return next(err);
  }
}

async function refresh(req, res, next) {
  try {
    const { refreshToken } = req.body || {};
    if (!refreshToken) {
      return next(new AppError(400, 'Refresh token is required.', 'MISSING_REFRESH_TOKEN'));
    }

    try {
      verifyRefreshToken(refreshToken);
    } catch {
      return next(new AppError(401, 'Invalid or expired refresh token.', 'INVALID_REFRESH_TOKEN'));
    }

    const incomingHash = hashToken(refreshToken);
    const storedToken = await RefreshToken.findOne({ tokenHash: incomingHash });

    if (!storedToken) {
      return next(new AppError(401, 'Refresh session not found.', 'SESSION_NOT_FOUND'));
    }

    if (storedToken.revokedAt) {
      // Token reuse detected: revoke the entire token family immediately
      await RefreshToken.updateMany(
        { familyId: storedToken.familyId, revokedAt: null },
        { $set: { revokedAt: new Date() } }
      );
      return next(
        new AppError(
          401,
          'Refresh token reuse detected. Session revoked, please log in again.',
          'TOKEN_REUSE_DETECTED'
        )
      );
    }

    if (storedToken.expiresAt <= new Date()) {
      return next(new AppError(401, 'Refresh token expired. Please log in again.', 'REFRESH_EXPIRED'));
    }

    const user = await User.findById(storedToken.userId).populate('userRoleId');
    if (!user || user.status !== 'ACTIVE' || !user.userRoleId) {
      return next(new AppError(403, 'User account is inactive or missing.', 'ACCOUNT_INACTIVE'));
    }

    const newRefreshToken = signRefreshToken({
      userId: user._id,
      familyId: storedToken.familyId,
      jti: crypto.randomUUID(),
    });
    const newHash = hashToken(newRefreshToken);

    await RefreshToken.create({
      userId: user._id,
      tokenHash: newHash,
      familyId: storedToken.familyId,
      expiresAt: new Date(Date.now() + parseDurationMs(env.JWT_REFRESH_EXPIRES_IN)),
      userAgent: String(req.headers['user-agent'] || '').slice(0, 255),
    });

    storedToken.revokedAt = new Date();
    storedToken.replacedByTokenHash = newHash;
    await storedToken.save();

    const accessToken = signAccessToken({
      userId: user._id,
      userRoleId: user.userRoleId._id,
      role: user.userRoleId.name,
    });

    return res.status(200).json({
      ok: true,
      accessToken,
      refreshToken: newRefreshToken,
    });
  } catch (err) {
    return next(err);
  }
}

async function logout(req, res, next) {
  try {
    const { refreshToken } = req.body || {};
    if (refreshToken) {
      await RefreshToken.updateOne(
        { tokenHash: hashToken(refreshToken), revokedAt: null },
        { $set: { revokedAt: new Date() } }
      );
    }
    return res.status(200).json({ ok: true, message: 'Logged out successfully.' });
  } catch (err) {
    return next(err);
  }
}

async function acceptInvite(req, res, next) {
  try {
    const { token, password } = req.body || {};
    if (!token || !password) {
      return next(new AppError(400, 'Invitation token and password are required.', 'MISSING_FIELDS'));
    }

    if (String(password).length < 8) {
      return next(new AppError(400, 'Password must be at least 8 characters long.', 'WEAK_PASSWORD'));
    }

    const credential = await UserCredential.findOne({ inviteTokenHash: hashToken(token) });
    if (!credential || !credential.inviteExpiresAt || credential.inviteExpiresAt <= new Date()) {
      return next(new AppError(400, 'Invalid or expired invitation link.', 'INVALID_INVITE'));
    }

    const user = await User.findById(credential.userId).populate('userRoleId');
    if (!user || !user.isInvited || user.status === 'SUSPENDED') {
      return next(new AppError(403, 'Invitation is no longer valid.', 'INVALID_INVITE'));
    }

    credential.passwordHash = await bcrypt.hash(String(password), 10);
    credential.inviteTokenHash = null;
    credential.inviteExpiresAt = null;
    credential.passwordUpdatedAt = new Date();
    await credential.save();

    user.status = 'ACTIVE';
    user.lastLoginAt = new Date();
    await user.save();

    const profile = await loadProfileByRole(user._id, user.userRoleId.name);
    const { accessToken, refreshToken } = await issueTokenPair(user, req.headers['user-agent']);

    return res.status(200).json({
      ok: true,
      accessToken,
      refreshToken,
      ...formatAuthPayload(user, profile),
    });
  } catch (err) {
    return next(err);
  }
}

async function me(req, res, next) {
  try {
    const profile = await loadProfileByRole(req.user._id, req.roleName);
    return res.status(200).json({
      ok: true,
      ...formatAuthPayload(req.user, profile),
    });
  } catch (err) {
    return next(err);
  }
}

async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword) {
      return next(
        new AppError(400, 'Current password and new password are required.', 'MISSING_FIELDS')
      );
    }

    if (String(newPassword).length < 8) {
      return next(
        new AppError(400, 'New password must be at least 8 characters long.', 'WEAK_PASSWORD')
      );
    }

    const credential = await UserCredential.findOne({ userId: req.user._id });
    if (!credential || !credential.passwordHash) {
      return next(new AppError(400, 'Password credentials not found.', 'NO_CREDENTIALS'));
    }

    const isMatch = await bcrypt.compare(String(currentPassword), credential.passwordHash);
    if (!isMatch) {
      return next(new AppError(401, 'Current password is incorrect.', 'INVALID_PASSWORD'));
    }

    credential.passwordHash = await bcrypt.hash(String(newPassword), 10);
    credential.passwordUpdatedAt = new Date();
    await credential.save();

    await revokeAllUserRefreshTokens(req.user._id);
    const { accessToken, refreshToken } = await issueTokenPair(
      req.user,
      req.headers['user-agent']
    );

    return res.status(200).json({
      ok: true,
      message: 'Password updated successfully.',
      accessToken,
      refreshToken,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  login,
  refresh,
  logout,
  acceptInvite,
  me,
  changePassword,
};
