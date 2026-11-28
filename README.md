# Talkisam EMS — Employee Management System

Invite-only, JWT-authenticated, role-based Employee Management System built with **React.js (Vite)**, **Node.js + Express.js**, and **MongoDB (Mongoose)**.

- **Live Frontend (Vercel)**: https://talkisam-ems-frontend.vercel.app
- **Live Backend API (Render)**: https://talkisam-ems-api.onrender.com/api
- **Health Check**: https://talkisam-ems-api.onrender.com/api/health
- **Repository**: https://github.com/albe68/talkisam-ems

---

## Interview Demo Flow (Step-by-Step UI Walkthrough)

1. **Start Local Servers**:
   - Run `npm run dev` in `backend/` (`http://localhost:5000`) and `npm run dev` in `frontend/` (`http://localhost:5173`), then open `http://localhost:5173`.
2. **Demonstrate Uninvited Login Rejection**:
   - On `/login`, enter an uninvited email (e.g. `stranger@gmail.com`) and any password → click **Sign In** → shows: *"Access denied. Only employees invited by a Super Admin can log in."*
3. **Sign In as Super Admin**:
   - Enter `superadmin@company.com` / `SuperAdmin@123` (click the eye icon to demonstrate **Show / Hide Password**) → click **Sign In** → lands on the **Super Admin Homescreen** (`/admin`).
4. **Tour the Super Admin Homescreen**:
   - Highlight the 4 KPI cards (**Total Employees**, **Active Employees**, **Pending Invites**, **Suspended**), the **Departments** breakdown, and the **Recently Invited / Added Employees** table.
5. **Invite a New Employee (Invite-Only Onboarding)**:
   - Click **Invite Employee** (or **Employees → + Add / Invite Employee**).
   - Enter **Work Email**, **Department**, **Designation**, **10-digit Phone**, and **Date of Joining** (Super Admin does not set `Full Name` or password) → click **Create & Invite**.
   - Show the **`INVITED`** status badge, **Pending Invites** increment, and the **Shareable One-Time Invite Link** banner with **Copy** (plus the **Invite Link** button on any `INVITED` row).
6. **Demonstrate Pending-Activation Block**:
   - Copy the invite link, open `/login` in an Incognito window, and try signing in with the newly invited email before activation → shows: *"Your invitation is pending activation. Please open your invite link to set a password."*
7. **Employee Accepts Invite & Completes Profile**:
   - Open the `/accept-invite?token=...` link in the Incognito window → enter password (min 8 chars) and confirm (using **Show / Hide Password**) → click **Activate & Continue**.
   - Lands on **Employee Portal** (`/employee`) with the incomplete-profile prompt → fill in **Full Name** + **10-digit Phone** → click **Save Profile** → header and sidebar update immediately, and demonstrate **Change Password**.
8. **Demonstrate Role-Based Isolation**:
   - In the Employee Incognito window, change the browser URL to `http://localhost:5173/admin` → `ProtectedRoute` redirects immediately back to `/employee` (and backend `/api/admin/*` blocks employee tokens with `403`).
9. **Super Admin Detail View, Edit, Suspend & Delete**:
   - Back in the Super Admin window, refresh **Homescreen** (`/admin`) → **Active Employees** updates and the employee's completed **Full Name** appears.
   - Click anywhere on an employee row (from **Homescreen** or **Employees**) → opens **Employee Details** (`/admin/employees/:id`).
   - Click **Edit** → change **Account Status** to **`SUSPENDED`** → save → **Homescreen** shows **Suspended: 1**, all active `refresh_tokens` for that employee are revoked, and employee login is blocked with `403 ACCOUNT_SUSPENDED` until restored to `ACTIVE`.
   - Click **Delete** → cascade-deletes the employee across `employees`, `user_credentials`, `refresh_tokens`, and `users`.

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
