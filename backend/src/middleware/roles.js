const AppError = require('../utils/AppError');

function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.roleName || !allowedRoles.includes(req.roleName)) {
      return next(
        new AppError(
          403,
          'Forbidden: you do not have permission to access this resource.',
          'FORBIDDEN_ROLE'
        )
      );
    }
    return next();
  };
}

module.exports = { authorizeRoles };
