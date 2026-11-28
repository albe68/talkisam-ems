const bcrypt = require('bcryptjs');
const env = require('../config/env');
const { connectDB } = require('../config/db');
const Admin = require('../models/Admin');
const User = require('../models/User');
const UserCredential = require('../models/UserCredential');
const UserRole = require('../models/UserRole');
const { generateNextCode } = require('../utils/userLifecycle');

const DEFAULT_ROLES = [
  {
    name: 'super_admin',
    label: 'Super Admin',
    permissions: [
      'dashboard:read',
      'employee:create',
      'employee:read',
      'employee:update',
      'employee:delete',
    ],
  },
  {
    name: 'employee',
    label: 'Employee',
    permissions: ['profile:read', 'profile:update'],
  },
];

async function seedRoles() {
  const rolesByName = {};
  for (const roleDef of DEFAULT_ROLES) {
    const roleDoc = await UserRole.findOneAndUpdate(
      { name: roleDef.name },
      { $set: { label: roleDef.label, permissions: roleDef.permissions } },
      { upsert: true, new: true }
    );
    rolesByName[roleDef.name] = roleDoc;
  }
  return rolesByName;
}

async function seedInitialData() {
  const roles = await seedRoles();
  const superAdminRole = roles.super_admin;

  const existingSuperAdmin = await User.findOne({ userRoleId: superAdminRole._id }).lean();
  if (existingSuperAdmin) {
    return { roles, seededAdmin: false, email: existingSuperAdmin.email };
  }

  const email = env.SUPER_ADMIN_EMAIL.toLowerCase().trim();
  const passwordHash = await bcrypt.hash(env.SUPER_ADMIN_PASSWORD, 10);

  let createdUser = null;
  let createdCred = null;

  try {
    createdUser = await User.create({
      email,
      userRoleId: superAdminRole._id,
      status: 'ACTIVE',
      isInvited: true,
    });

    createdCred = await UserCredential.create({
      userId: createdUser._id,
      passwordHash,
      passwordUpdatedAt: new Date(),
    });

    const adminCode = await generateNextCode(Admin, 'adminCode', 'ADM');
    await Admin.create({
      userId: createdUser._id,
      adminCode,
      fullName: env.SUPER_ADMIN_NAME,
      title: 'Super Administrator',
    });

    return { roles, seededAdmin: true, email };
  } catch (err) {
    if (createdCred) await UserCredential.deleteOne({ _id: createdCred._id });
    if (createdUser) await User.deleteOne({ _id: createdUser._id });
    throw err;
  }
}

if (require.main === module) {
  connectDB()
    .then(() => seedInitialData())
    .then((result) => {
      console.log('Seed completed:', result);
      process.exit(0);
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}

module.exports = { seedRoles, seedInitialData };
