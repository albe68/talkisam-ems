const Admin = require('../models/Admin');
const Employee = require('../models/Employee');
const AppError = require('../utils/AppError');
const { validatePhone10 } = require('../utils/validators');

async function getProfile(req, res, next) {
  try {
    const profile =
      req.roleName === 'super_admin'
        ? await Admin.findOne({ userId: req.user._id }).lean()
        : await Employee.findOne({ userId: req.user._id }).lean();

    if (!profile) {
      return next(new AppError(404, 'Profile record not found.', 'PROFILE_NOT_FOUND'));
    }

    return res.status(200).json({
      ok: true,
      user: {
        id: req.user._id,
        email: req.user.email,
        role: req.roleName,
        roleLabel: req.userRole?.label || req.roleName,
        status: req.user.status,
        lastLoginAt: req.user.lastLoginAt,
      },
      profile,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateProfile(req, res, next) {
  try {
    const { fullName, phone } = req.body || {};

    const Model = req.roleName === 'super_admin' ? Admin : Employee;
    const profile = await Model.findOne({ userId: req.user._id });
    if (!profile) {
      return next(new AppError(404, 'Profile record not found.', 'PROFILE_NOT_FOUND'));
    }

    if (fullName !== undefined) {
      const trimmedName = String(fullName).trim();
      if (!trimmedName) {
        return next(new AppError(400, 'Full name cannot be empty.', 'INVALID_FULL_NAME'));
      }
      profile.fullName = trimmedName;
    }

    if (phone !== undefined) {
      profile.phone = validatePhone10(phone);
    }

    if (fullName !== undefined || phone !== undefined) {
      await profile.save();
    }

    return res.status(200).json({
      ok: true,
      profile,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { getProfile, updateProfile };
