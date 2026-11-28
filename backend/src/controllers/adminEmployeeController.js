const env = require('../config/env');
const Admin = require('../models/Admin');
const Employee = require('../models/Employee');
const User = require('../models/User');
const UserCredential = require('../models/UserCredential');
const UserRole = require('../models/UserRole');
const AppError = require('../utils/AppError');
const { generateInviteToken } = require('../utils/inviteToken');
const { normalizeAndValidateEmail, validatePhone10 } = require('../utils/validators');
const {
  cascadeDeleteEmployee,
  generateNextCode,
  revokeAllUserRefreshTokens,
} = require('../utils/userLifecycle');

function formatEmployeeRecord(empDoc, userDoc) {
  const user = userDoc || empDoc.userId;
  return {
    id: empDoc._id,
    userId: user?._id || empDoc.userId,
    employeeCode: empDoc.employeeCode,
    fullName: empDoc.fullName,
    email: user?.email || '',
    status: user?.status || 'INVITED',
    isInvited: user?.isInvited ?? true,
    department: empDoc.department || '',
    designation: empDoc.designation || '',
    phone: empDoc.phone || '',
    dateOfJoining: empDoc.dateOfJoining,
    lastLoginAt: user?.lastLoginAt || null,
    createdAt: empDoc.createdAt,
    updatedAt: empDoc.updatedAt,
  };
}

function buildInviteUrl(rawToken) {
  const baseUrl = String(env.PRIMARY_CLIENT_URL || env.CLIENT_URL || 'http://localhost:5173')
    .split(',')[0]
    .trim()
    .replace(/\/+$/, '');
  return `${baseUrl}/accept-invite?token=${rawToken}`;
}

async function getDashboard(req, res, next) {
  try {
    const employeeRole = await UserRole.findOne({ name: 'employee' }).lean();
    if (!employeeRole) {
      return res.status(200).json({
        ok: true,
        stats: { totalEmployees: 0, activeCount: 0, invitedCount: 0, suspendedCount: 0 },
        departments: [],
        recentEmployees: [],
      });
    }

    const employeeUsers = await User.find({ userRoleId: employeeRole._id })
      .select('_id')
      .lean();
    const employeeUserIds = employeeUsers.map((u) => u._id);

    const [statusAgg, departmentsAgg, recentDocs] = await Promise.all([
      User.aggregate([
        { $match: { userRoleId: employeeRole._id } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Employee.aggregate([
        { $match: { userId: { $in: employeeUserIds } } },
        {
          $group: {
            _id: {
              $cond: [{ $eq: ['$department', ''] }, 'Unassigned', '$department'],
            },
            count: { $sum: 1 },
          },
        },
        { $sort: { count: -1, _id: 1 } },
      ]),
      Employee.find({ userId: { $in: employeeUserIds } })
        .sort({ createdAt: -1 })
        .limit(5)
        .populate({ path: 'userId', select: 'email status isInvited lastLoginAt' })
        .lean(),
    ]);

    const counts = { ACTIVE: 0, INVITED: 0, SUSPENDED: 0 };
    for (const row of statusAgg) {
      if (row._id && counts[row._id] !== undefined) {
        counts[row._id] = row.count;
      }
    }

    const totalEmployees = counts.ACTIVE + counts.INVITED + counts.SUSPENDED;

    return res.status(200).json({
      ok: true,
      stats: {
        totalEmployees,
        activeCount: counts.ACTIVE,
        invitedCount: counts.INVITED,
        suspendedCount: counts.SUSPENDED,
      },
      departments: departmentsAgg.map((d) => ({
        department: d._id || 'Unassigned',
        count: d.count,
      })),
      recentEmployees: recentDocs.map((emp) => formatEmployeeRecord(emp)),
    });
  } catch (err) {
    return next(err);
  }
}

async function listEmployees(req, res, next) {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 10));
    const search = String(req.query.search || '').trim();
    const status = String(req.query.status || '').trim().toUpperCase();
    const department = String(req.query.department || '').trim();

    const employeeRole = await UserRole.findOne({ name: 'employee' }).lean();
    if (!employeeRole) {
      return res.status(200).json({
        ok: true,
        data: [],
        pagination: { total: 0, page, limit, totalPages: 1 },
      });
    }

    const userQuery = { userRoleId: employeeRole._id };
    if (status && ['INVITED', 'ACTIVE', 'SUSPENDED'].includes(status)) {
      userQuery.status = status;
    }

    const matchingUsers = await User.find(userQuery).select('_id').lean();
    const empFilter = {
      userId: { $in: matchingUsers.map((u) => u._id) },
    };

    if (department) {
      empFilter.department = new RegExp(`^${department.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
    }

    if (search) {
      const safeRegex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      const emailUsers = await User.find({
        userRoleId: employeeRole._id,
        email: safeRegex,
      })
        .select('_id')
        .lean();

      const emailUserIds = emailUsers.map((u) => u._id);

      empFilter.$or = [
        { fullName: safeRegex },
        { employeeCode: safeRegex },
        { department: safeRegex },
        { designation: safeRegex },
        ...(emailUserIds.length ? [{ userId: { $in: emailUserIds } }] : []),
      ];
    }

    const [total, employees] = await Promise.all([
      Employee.countDocuments(empFilter),
      Employee.find(empFilter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate({ path: 'userId', select: 'email status isInvited lastLoginAt' })
        .lean(),
    ]);

    return res.status(200).json({
      ok: true,
      data: employees.map((emp) => formatEmployeeRecord(emp)),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function getEmployeeById(req, res, next) {
  try {
    const employee = await Employee.findById(req.params.id)
      .populate({ path: 'userId', select: 'email status isInvited lastLoginAt' })
      .lean();

    if (!employee) {
      return next(new AppError(404, 'Employee not found.', 'EMPLOYEE_NOT_FOUND'));
    }

    return res.status(200).json({
      ok: true,
      employee: formatEmployeeRecord(employee),
    });
  } catch (err) {
    return next(err);
  }
}

async function createEmployee(req, res, next) {
  let createdUser = null;
  let createdCred = null;

  try {
    const {
      fullName = '',
      email,
      department = '',
      designation = '',
      phone = '',
      dateOfJoining,
    } = req.body || {};

    const normalizedEmail = normalizeAndValidateEmail(email);
    const validatedPhone = validatePhone10(phone);

    const existingUser = await User.findOne({ email: normalizedEmail }).lean();
    if (existingUser) {
      return next(
        new AppError(409, 'An account with this email already exists.', 'EMAIL_ALREADY_EXISTS')
      );
    }

    const [employeeRole, adminDoc] = await Promise.all([
      UserRole.findOne({ name: 'employee' }),
      Admin.findOne({ userId: req.user._id }).lean(),
    ]);

    if (!employeeRole) {
      return next(new AppError(500, 'Employee role is not seeded.', 'ROLE_MISSING'));
    }

    createdUser = await User.create({
      email: normalizedEmail,
      userRoleId: employeeRole._id,
      status: 'INVITED',
      isInvited: true,
      invitedBy: req.user._id,
    });

    const invite = generateInviteToken();
    createdCred = await UserCredential.create({
      userId: createdUser._id,
      inviteTokenHash: invite.tokenHash,
      inviteExpiresAt: invite.expiresAt,
    });
    const inviteUrl = buildInviteUrl(invite.rawToken);

    const employeeCode = await generateNextCode(Employee, 'employeeCode', 'EMP');
    const employee = await Employee.create({
      userId: createdUser._id,
      employeeCode,
      fullName: String(fullName || '').trim(),
      department: String(department || '').trim(),
      designation: String(designation || '').trim(),
      phone: validatedPhone,
      dateOfJoining: dateOfJoining ? new Date(dateOfJoining) : new Date(),
      createdByAdminId: adminDoc?._id || null,
    });

    return res.status(201).json({
      ok: true,
      employee: formatEmployeeRecord(employee, createdUser),
      inviteUrl,
    });
  } catch (err) {
    if (createdCred) await UserCredential.deleteOne({ _id: createdCred._id });
    if (createdUser) await User.deleteOne({ _id: createdUser._id });
    return next(err);
  }
}

async function updateEmployee(req, res, next) {
  try {
    const employee = await Employee.findById(req.params.id);
    if (!employee) {
      return next(new AppError(404, 'Employee not found.', 'EMPLOYEE_NOT_FOUND'));
    }

    const user = await User.findById(employee.userId).populate('userRoleId');
    if (!user) {
      return next(new AppError(404, 'Linked user account not found.', 'USER_NOT_FOUND'));
    }

    if (user.userRoleId?.name === 'super_admin') {
      return next(new AppError(403, 'Cannot modify a Super Admin account here.', 'FORBIDDEN'));
    }

    const { fullName, email, department, designation, phone, dateOfJoining, status } = req.body || {};

    if (email !== undefined) {
      const normalizedEmail = normalizeAndValidateEmail(email);
      if (normalizedEmail !== user.email) {
        const duplicate = await User.findOne({
          email: normalizedEmail,
          _id: { $ne: user._id },
        }).lean();
        if (duplicate) {
          return next(
            new AppError(409, 'Another user already uses this email.', 'EMAIL_ALREADY_EXISTS')
          );
        }
        user.email = normalizedEmail;
      }
    }

    if (status !== undefined) {
      if (!['INVITED', 'ACTIVE', 'SUSPENDED'].includes(status)) {
        return next(new AppError(400, 'Invalid status value.', 'INVALID_STATUS'));
      }
      user.status = status;
      if (status === 'SUSPENDED') {
        await revokeAllUserRefreshTokens(user._id);
      }
    }

    if (fullName !== undefined) employee.fullName = String(fullName).trim();
    if (department !== undefined) employee.department = String(department).trim();
    if (designation !== undefined) employee.designation = String(designation).trim();
    if (phone !== undefined) employee.phone = validatePhone10(phone);
    if (dateOfJoining !== undefined && dateOfJoining) {
      employee.dateOfJoining = new Date(dateOfJoining);
    }

    await Promise.all([user.save(), employee.save()]);

    return res.status(200).json({
      ok: true,
      employee: formatEmployeeRecord(employee, user),
    });
  } catch (err) {
    return next(err);
  }
}

async function resendInvite(req, res, next) {
  try {
    const employee = await Employee.findById(req.params.id);
    if (!employee) {
      return next(new AppError(404, 'Employee not found.', 'EMPLOYEE_NOT_FOUND'));
    }

    const user = await User.findById(employee.userId);
    if (!user) {
      return next(new AppError(404, 'Linked user account not found.', 'USER_NOT_FOUND'));
    }

    if (user.status !== 'INVITED') {
      return next(
        new AppError(400, 'Invite can only be resent for employees in INVITED status.', 'NOT_INVITED_STATUS')
      );
    }

    const invite = generateInviteToken();
    await UserCredential.findOneAndUpdate(
      { userId: user._id },
      {
        $set: {
          inviteTokenHash: invite.tokenHash,
          inviteExpiresAt: invite.expiresAt,
        },
      },
      { upsert: true, new: true }
    );

    return res.status(200).json({
      ok: true,
      inviteUrl: buildInviteUrl(invite.rawToken),
      expiresAt: invite.expiresAt,
    });
  } catch (err) {
    return next(err);
  }
}

async function deleteEmployee(req, res, next) {
  try {
    const employee = await Employee.findById(req.params.id);
    if (!employee) {
      return next(new AppError(404, 'Employee not found.', 'EMPLOYEE_NOT_FOUND'));
    }

    await cascadeDeleteEmployee(employee);

    return res.status(200).json({
      ok: true,
      message: 'Employee deleted successfully.',
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getDashboard,
  listEmployees,
  getEmployeeById,
  createEmployee,
  updateEmployee,
  resendInvite,
  deleteEmployee,
};
