const User = require('../models/User');
const AppError = require('../utils/AppError');
const { verifyAccessToken } = require('../utils/jwt');

async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return next(new AppError(401, 'Authentication required. Please log in.', 'NO_TOKEN'));
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return next(new AppError(401, 'Authentication token is missing.', 'NO_TOKEN'));
    }

    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch (err) {
      const code = err.name === 'TokenExpiredError' ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN';
      return next(new AppError(401, 'Invalid or expired access token.', code));
    }

    const user = await User.findById(payload.sub).populate('userRoleId');
    if (!user) {
      return next(new AppError(401, 'Account no longer exists.', 'USER_NOT_FOUND'));
    }

    if (user.status !== 'ACTIVE') {
      return next(
        new AppError(
          403,
          user.status === 'SUSPENDED'
            ? 'Your account has been suspended. Please contact a Super Admin.'
            : 'Your account is not active yet.',
          'ACCOUNT_INACTIVE'
        )
      );
    }

    if (!user.userRoleId || !user.userRoleId.name) {
      return next(new AppError(403, 'User role mapping is invalid.', 'ROLE_MISSING'));
    }

    req.user = user;
    req.userRole = user.userRoleId;
    req.roleName = user.userRoleId.name;
    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = { authenticate };
