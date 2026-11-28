const { after, before, describe, it } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

const TEST_DB_URL =
  process.env.TEST_DB_URL || 'mongodb://127.0.0.1:27017/ems_integration_test';

process.env.NODE_ENV = 'test';
process.env.DB_URL = TEST_DB_URL;

const { connectDB } = require('../src/config/db');
const { seedInitialData } = require('../src/seeds/seedInitialData');
const app = require('../src/app');
const env = require('../src/config/env');

const Admin = require('../src/models/Admin');
const Employee = require('../src/models/Employee');
const RefreshToken = require('../src/models/RefreshToken');
const User = require('../src/models/User');
const UserCredential = require('../src/models/UserCredential');
const UserRole = require('../src/models/UserRole');

let server;
let baseUrl;

async function api(path, options = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const data = await res.json();
  return { status: res.status, data };
}

describe('EMS Full API & Normalized Schema Integration Tests', () => {
  before(async () => {
    await connectDB(TEST_DB_URL);
    await mongoose.connection.db.dropDatabase();
    await seedInitialData();

    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}/api`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.db.dropDatabase();
      await mongoose.disconnect();
    }
  });

  it('rejects uninvited email on login with 403', async () => {
    const res = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'stranger@example.com', password: 'Password123!' }),
    });
    assert.equal(res.status, 403);
    assert.equal(res.data.code, 'NOT_INVITED');
  });

  it('logs in seeded Super Admin, creates/lists/edits/invites/deletes employee, and enforces RBAC & refresh rotation', async () => {
    // 1. Super Admin login
    const adminLogin = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: env.SUPER_ADMIN_EMAIL,
        password: env.SUPER_ADMIN_PASSWORD,
      }),
    });
    assert.equal(adminLogin.status, 200);
    assert.ok(adminLogin.data.accessToken);
    assert.ok(adminLogin.data.refreshToken);
    assert.equal(adminLogin.data.user.role, 'super_admin');
    assert.equal(adminLogin.data.profile.adminCode, 'ADM-0001');

    const adminHeaders = { Authorization: `Bearer ${adminLogin.data.accessToken}` };

    // Verify 6-collection mapping in DB
    const rolesCount = await UserRole.countDocuments();
    const adminCount = await Admin.countDocuments();
    const refreshCount = await RefreshToken.countDocuments();
    assert.equal(rolesCount, 2);
    assert.equal(adminCount, 1);
    assert.equal(refreshCount, 1);

    // 2. Reject invalid email and invalid phone (must be 10 digits)
    const badEmailRes = await api('/admin/employees', {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ email: 'not-an-email', phone: '9876543210' }),
    });
    assert.equal(badEmailRes.status, 400);
    assert.equal(badEmailRes.data.code, 'INVALID_EMAIL');

    const badPhoneRes = await api('/admin/employees', {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ email: 'valid@company.com', phone: '12345' }),
    });
    assert.equal(badPhoneRes.status, 400);
    assert.equal(badPhoneRes.data.code, 'INVALID_PHONE');

    // 3. Super Admin invites an employee without setting fullName initially
    const createRes = await api('/admin/employees', {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({
        email: 'alice@company.com',
        department: 'Engineering',
        designation: 'Backend Engineer',
        phone: '9876543210',
      }),
    });
    assert.equal(createRes.status, 201);
    assert.equal(createRes.data.employee.employeeCode, 'EMP-0001');
    assert.equal(createRes.data.employee.fullName, '');
    assert.equal(createRes.data.employee.status, 'INVITED');
    assert.ok(createRes.data.inviteUrl);

    const inviteToken = new URL(createRes.data.inviteUrl).searchParams.get('token');
    assert.ok(inviteToken);

    // 3. Pending invited employee cannot log in before accepting invite
    const pendingLogin = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'alice@company.com', password: 'SomePassword1!' }),
    });
    assert.equal(pendingLogin.status, 403);
    assert.equal(pendingLogin.data.code, 'INVITE_PENDING');

    // 4. Employee accepts invite and sets password
    const acceptRes = await api('/auth/accept-invite', {
      method: 'POST',
      body: JSON.stringify({ token: inviteToken, password: 'AlicePassword@123' }),
    });
    assert.equal(acceptRes.status, 200);
    assert.equal(acceptRes.data.user.role, 'employee');
    assert.equal(acceptRes.data.user.status, 'ACTIVE');
    assert.ok(acceptRes.data.accessToken);
    assert.ok(acceptRes.data.refreshToken);

    const empHeaders = { Authorization: `Bearer ${acceptRes.data.accessToken}` };

    // 5. RBAC: employee cannot access Super Admin endpoints
    const forbiddenAdminList = await api('/admin/employees', { headers: empHeaders });
    assert.equal(forbiddenAdminList.status, 403);

    // 6. Employee reads profile and completes it with fullName & phone
    const profileRes = await api('/employee/profile', { headers: empHeaders });
    assert.equal(profileRes.status, 200);
    assert.equal(profileRes.data.profile.fullName, '');

    const patchProfile = await api('/employee/profile', {
      method: 'PATCH',
      headers: empHeaders,
      body: JSON.stringify({ fullName: 'Alice Johnson', phone: '9876543211' }),
    });
    assert.equal(patchProfile.status, 200);
    assert.equal(patchProfile.data.profile.fullName, 'Alice Johnson');
    assert.equal(patchProfile.data.profile.phone, '9876543211');

    // 7. Refresh token rotation & replay protection
    const oldRefresh = acceptRes.data.refreshToken;
    const rotated = await api('/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({ refreshToken: oldRefresh }),
    });
    assert.equal(rotated.status, 200);
    assert.ok(rotated.data.accessToken);
    assert.notEqual(rotated.data.refreshToken, oldRefresh);

    // Replaying old refresh token triggers family revocation
    const replay = await api('/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({ refreshToken: oldRefresh }),
    });
    assert.equal(replay.status, 401);
    assert.equal(replay.data.code, 'TOKEN_REUSE_DETECTED');

    // Subsequent refresh using the rotated token should also now fail (family revoked)
    const afterRevoke = await api('/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({ refreshToken: rotated.data.refreshToken }),
    });
    assert.equal(afterRevoke.status, 401);

    // 8. Super Admin dashboard & list & edit
    const dashRes = await api('/admin/dashboard', { headers: adminHeaders });
    assert.equal(dashRes.status, 200);
    assert.equal(dashRes.data.stats.totalEmployees, 1);
    assert.equal(dashRes.data.stats.activeCount, 1);

    const empId = createRes.data.employee.id;
    const editRes = await api(`/admin/employees/${empId}`, {
      method: 'PUT',
      headers: adminHeaders,
      body: JSON.stringify({
        fullName: 'Alice M. Johnson',
        department: 'Platform',
        designation: 'Senior Engineer',
        status: 'ACTIVE',
      }),
    });
    assert.equal(editRes.status, 200);
    assert.equal(editRes.data.employee.fullName, 'Alice M. Johnson');
    assert.equal(editRes.data.employee.department, 'Platform');

    // 9. Suspend employee -> increments dashboard suspendedCount & blocks login
    const suspendRes = await api(`/admin/employees/${empId}`, {
      method: 'PUT',
      headers: adminHeaders,
      body: JSON.stringify({ status: 'SUSPENDED' }),
    });
    assert.equal(suspendRes.status, 200);
    assert.equal(suspendRes.data.employee.status, 'SUSPENDED');

    const dashAfterSuspend = await api('/admin/dashboard', { headers: adminHeaders });
    assert.equal(dashAfterSuspend.data.stats.suspendedCount, 1);

    const suspendedLogin = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'alice@company.com', password: 'AlicePassword@123' }),
    });
    assert.equal(suspendedLogin.status, 403);
    assert.equal(suspendedLogin.data.code, 'ACCOUNT_SUSPENDED');

    // 10. Super Admin deletes employee -> cascades across Employee, UserCredential, RefreshToken, User
    const delRes = await api(`/admin/employees/${empId}`, {
      method: 'DELETE',
      headers: adminHeaders,
    });
    assert.equal(delRes.status, 200);

    assert.equal(await Employee.countDocuments(), 0);
    assert.equal(await User.countDocuments({ email: 'alice@company.com' }), 0);
    assert.equal(await UserCredential.countDocuments({ userId: acceptRes.data.user.id }), 0);
    assert.equal(await RefreshToken.countDocuments({ userId: acceptRes.data.user.id }), 0);
  });
});
