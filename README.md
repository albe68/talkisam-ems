# Talkisam EMS — Employee Management System

Invite-only, JWT-authenticated, role-based Employee Management System built with **React.js (Vite)**, **Node.js + Express.js**, and **MongoDB (Mongoose)**.

- **Live Frontend (Vercel)**: https://talkisam-ems-frontend.vercel.app
- **Live Backend API (Render)**: https://talkisam-ems-api.onrender.com/api
- **Health Check**: https://talkisam-ems-api.onrender.com/api/health
- **Repository**: https://github.com/albe68/talkisam-ems

---

## UI Verification Flow (Scenario-by-Scenario Guide)

Open the live frontend at **https://talkisam-ems-frontend.vercel.app** (or `http://localhost:5173` locally).
> **Note**: Render's free tier sleeps after 15 minutes of inactivity, so the first request may take ~30–50 seconds to wake up.
> **Seeded Super Admin**: `superadmin@company.com` / `SuperAdmin@123`

### Scenario 1: Uninvited User Cannot Log In
- **Steps**: Open `/login` → enter any uninvited email (e.g. `stranger@gmail.com`) and any password → click **Sign In**.
- **Expected UI**: Red error banner appears: *"Access denied. Only employees invited by a Super Admin can log in."*

### Scenario 2: Email Validation & Show / Hide Password
- **Steps**: On `/login`, type an invalid email (e.g. `test@invalid`) → click **Sign In**; click the **eye icon** inside the password field.
- **Expected UI**: Inline validation error blocks invalid email submission; password toggles between hidden and visible text.

### Scenario 3: Super Admin Login & Homescreen Overview
- **Steps**: Enter `superadmin@company.com` and `SuperAdmin@123` → click **Sign In**.
- **Expected UI**: Redirects to `/admin` (**Super Admin Homescreen**) showing 4 KPI cards (**Total Employees**, **Active Employees**, **Pending Invites**, **Suspended**), **Departments** counts, and **Recently Invited / Added Employees**.

### Scenario 4: Invite a New Employee (With 10-Digit Phone Validation)
- **Steps**: Click **Invite Employee** (or **Employees → + Add / Invite Employee**) → enter **Work Email**, **Department**, **Designation**, **Phone** (10 digits), and **Date of Joining** → click **Create & Invite**. *(Super Admin does not set `Full Name` or a password.)*
- **Expected UI**:
  - Entering fewer/more than 10 digits or an invalid email shows an inline error **inside the modal**.
  - On success, the employee is added with status **`INVITED`** (`Profile pending`), **Pending Invites** increases, and a **Shareable One-Time Invite Link** banner with **Copy** appears at the top.
  - Clicking **Invite Link** on any `INVITED` row regenerates a fresh 72-hour invite link anytime.

### Scenario 5: Invited Employee Blocked Before Accepting Invite
- **Steps**: Copy the invite link first, open `/login` in an **Incognito / Private window**, and try signing in with the newly invited employee's email.
- **Expected UI**: Blocked with: *"Your invitation is pending activation. Please open your invite link to set a password."*

### Scenario 6: Employee Accepts Invite & Completes Profile
- **Steps**:
  1. Paste the copied `/accept-invite?token=...` link in the Incognito window.
  2. Enter a password (min 8 chars) and **Confirm Password** (test **Show / Hide Password**) → click **Activate & Continue**.
  3. On `/employee`, fill in **Full Name** and 10-digit **Phone** → click **Save Profile**.
- **Expected UI**: Account switches from `INVITED` → `ACTIVE`, opens **Employee Portal** (`/employee`) with an incomplete-profile prompt, and saving updates the welcome header and sidebar with the employee's name immediately.

### Scenario 7: Employee Password Change & Re-Login
- **Steps**: On `/employee`, enter **Current Password** and **New Password** (min 8 chars) → click **Update Password** → click **Sign out** → sign in again at `/login` with the new password.
- **Expected UI**: Password updates cleanly and future logins succeed with the new password.

### Scenario 8: Role-Based Access Control (Employee Blocked from Admin Portal)
- **Steps**: While logged in as an Employee, manually change the URL to `/admin` or `/admin/employees`.
- **Expected UI**: Immediately redirects back to `/employee` (and backend `/api/admin/*` routes reject employee tokens with `403`).

### Scenario 9: View Single Employee Details & Edit Employee (Super Admin)
- **Steps**: Return to the Super Admin window, refresh `/admin` or `/admin/employees`, click anywhere on an employee row → inspect details → click **Edit** → update Department/Designation → click **Save Changes**.
- **Expected UI**: Clicking any cell of a row (on **Homescreen** or **Employees**) opens `/admin/employees/:id` showing the employee's completed **Full Name**, contact info, and login timestamps.

### Scenario 10: Suspend & Re-Activate Employee
- **Steps**: On an `ACTIVE` employee, click **Edit** → change **Account Status** to **`SUSPENDED`** → save → check **Homescreen** (`/admin`) → try logging in as that employee in Incognito → edit status back to **`ACTIVE`**.
- **Expected UI**: **Homescreen** shows **Suspended: 1**, active sessions are revoked, suspended login shows *"Your account has been suspended. Please contact a Super Admin."*, and switching back to **`ACTIVE`** restores login access.

### Scenario 11: Search, Filter & Cascade Delete Employee
- **Steps**: On `/admin/employees`, test the search input (name, email, code, department) and status dropdown (`ACTIVE`, `INVITED`, `SUSPENDED`) → click the red **Delete** button (on the row or detail page) → click **Delete Permanently**.
- **Expected UI**: Employee is removed from the directory and cascade-deleted across `employees`, `user_credentials`, `refresh_tokens`, and `users`.

---

## All Features (One-Liners)

- **Invite-Only Onboarding**: Public registration is disabled; only employees invited by a Super Admin can activate and sign in.
- **Normalized 6-Collection MongoDB Schema**: Separates `user_roles`, `users` (`userRoleId`), `user_credentials` (`userId` + hashes), `refresh_tokens` (`userId` + TTL sessions), `admins`, and `employees`.
- **Dual-Token JWT Auth**: Issues short-lived (`15m`) stateless `Bearer` access tokens and `7d` SHA-256 hashed refresh tokens stored in `refresh_tokens` with automatic Axios `401` refresh-and-retry.
- **Refresh Token Rotation & Replay Detection**: Every refresh invalidates the old token and revokes the entire `familyId` session chain if an already-revoked token is replayed.
- **Role-Based Access Control (RBAC)**: Enforces `super_admin` vs `employee` permissions on both React routes (`ProtectedRoute`) and Express middleware (`authenticate` + `authorizeRoles`).
- **Super Admin Homescreen**: Summarizes Total, Active, Pending Invites, and Suspended counts alongside department distribution and clickable recent hires.
- **Super Admin Employee CRUD & Detail Page**: Supports paginated search, status filtering, invite creation, invite-link regeneration (`Invite Link` button), single-employee detail view, editing, suspension, and cascade deletion.
- **Employee Self-Service Portal**: Invited employees activate via one-time 72-hour invite links, complete their own `Full Name`, update their 10-digit `Phone`, and change their password.
- **Show / Hide Password Toggles**: Reusable `PasswordInput` eye toggle on Login, Invite Activation, and Change Password forms.
- **Bruno API Collection**: Includes scenario-wise collection at `backend/collections/talkisam-ems.postman_collection.json` for one-drop Bruno import.

---

## All Validations & Security Guards (One-Liners)

- **Uninvited Login Rejection**: Blocks any email not in `users` (or missing `isInvited`) with `403 NOT_INVITED`.
- **Pending Activation Guard**: Blocks `INVITED` accounts from logging in (`403 INVITE_PENDING`) until the one-time invite link is accepted.
- **Suspended Account Lockout**: Blocks `SUSPENDED` accounts on login and protected routes (`403 ACCOUNT_SUSPENDED`) and revokes all active refresh tokens upon suspension.
- **Email Format & Uniqueness**: Enforces valid `name@domain.tld` syntax (`400 INVALID_EMAIL`) on both frontend and backend and rejects duplicate accounts (`409 EMAIL_ALREADY_EXISTS`).
- **10-Digit Phone Validation**: Enforces exact 10 numeric digits (`/^\d{10}$/`, `400 INVALID_PHONE`) whenever a phone number is provided across admin and employee forms.
- **Password Strength & Verification**: Requires minimum 8 characters on invite acceptance and password change, verifying `currentPassword` via `bcryptjs` and revoking older refresh tokens on password change.
- **One-Time Invite Expiry**: Stores only SHA-256 `inviteTokenHash` with a 72-hour `inviteExpiresAt` window and clears it immediately upon activation.
- **Self-Service Field Lock**: Employees can edit only `fullName` (cannot be blank) and `phone`; `email`, `role`, `status`, `department`, and `designation` are locked to Super Admin.
- **Modal-Scoped & Safe Error Handling**: Hides internal DB errors behind user-friendly messages and renders form errors directly inside active modals.
- **Cascade & Rollback Integrity**: Compensating rollbacks prevent partial multi-collection writes on create failure, and employee deletion cascades across `employees`, `user_credentials`, `refresh_tokens`, and `users`.

---

## Database Architecture (6 Normalized Collections)
- `user_roles`: Role master table (`super_admin`, `employee`, `permissions`)
- `users`: Core user records with `userRoleId` -> `user_roles`, `status` (`INVITED`, `ACTIVE`, `SUSPENDED`), `isInvited`
- `user_credentials`: Password hashes & one-time invite token hashes (`userId` -> `users`)
- `refresh_tokens`: Stateful refresh token rotation & revocation (`userId` -> `users`, TTL auto-cleanup)
- `admins`: Super Admin profiles (`userId` -> `users`)
- `employees`: Employee profiles (`userId` -> `users`, `createdByAdminId` -> `admins`)

---

## Local Development Setup

### 1. Backend
```bash
cd backend
cp .env.example .env
npm install
npm run seed   # Seeds user_roles and initial Super Admin
npm run dev    # Starts Express API on http://localhost:5000
```

### 2. Frontend
```bash
cd frontend
cp .env.example .env
npm install
npm run dev    # Starts Vite app on http://localhost:5173
```

---

## Deployment Guide (GitHub + MongoDB Atlas + Render + Vercel)

1. **Repository (GitHub)**:
   - Pushed to `https://github.com/albe68/talkisam-ems.git` (`main`).
   - `.gitignore` excludes `node_modules/`, `.env`, `backend/.env`, `frontend/.env`, and `frontend/dist/`.

2. **Database (MongoDB Atlas Free M0)**:
   - Create a free M0 cluster, create a database user (URL-encode any special characters in the password), and allow **`0.0.0.0/0`** in **Network Access** so Render can connect.
   - Example URI: `mongodb+srv://<db_user>:<url_encoded_password>@<cluster>.mongodb.net/talkisam?retryWrites=true&w=majority`

3. **Backend (Render Free Web Service)**:
   - Connect `albe68/talkisam-ems` on Render (or use `render.yaml` Blueprint).
   - **Root Directory**: `backend`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/api/health`
   - **Environment Variables** (enter values without surrounding quotes in Render UI):
     - `NODE_ENV=production`
     - `DB_URL=<your-mongodb-atlas-uri>`
     - `JWT_ACCESS_SECRET=<random-64-char-hex>`
     - `JWT_REFRESH_SECRET=<different-random-64-char-hex>`
     - `JWT_ACCESS_EXPIRES_IN=15m`
     - `JWT_REFRESH_EXPIRES_IN=7d`
     - `CLIENT_URL=https://talkisam-ems-frontend.vercel.app,http://localhost:5173`
     - `INVITE_EXPIRES_HOURS=72`
     - `AUTH_RATE_LIMIT_MAX=40`
     - `SUPER_ADMIN_EMAIL=superadmin@company.com`
     - `SUPER_ADMIN_PASSWORD=<strong-admin-password>`
     - `SUPER_ADMIN_NAME=System Super Admin`

4. **Frontend (Vercel Free Tier)**:
   - Import `albe68/talkisam-ems` in Vercel.
   - **Root Directory**: `frontend`
   - **Framework Preset**: `Vite` (`frontend/vercel.json` handles SPA routing rewrites)
   - **Environment Variable**:
     - `VITE_API_URL=https://talkisam-ems-api.onrender.com/api`
   - Note: Vite bakes `VITE_API_URL` in at build time—if you change it in Vercel, trigger a **Redeploy**.
