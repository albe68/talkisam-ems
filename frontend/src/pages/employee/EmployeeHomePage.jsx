import { useEffect, useState } from 'react';
import { KeyRound, Save, UserCheck } from 'lucide-react';
import apiClient, { setStoredTokens } from '../../api/client';
import Layout from '../../components/Layout';
import PasswordInput from '../../components/PasswordInput';
import StatusBadge from '../../components/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { sanitizePhoneDigits, validatePhoneInput } from '../../utils/validators';

export default function EmployeeHomePage() {
  const { user, profile, setProfile } = useAuth();
  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');

  useEffect(() => {
    setFullName(profile?.fullName || '');
    setPhone(profile?.phone || '');
  }, [profile]);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwdMsg, setPwdMsg] = useState('');
  const [pwdErr, setPwdErr] = useState('');

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setProfileMsg('');
    setProfileErr('');

    const phoneErr = validatePhoneInput(phone);
    if (phoneErr) {
      setProfileErr(phoneErr);
      return;
    }

    try {
      const { data } = await apiClient.patch('/employee/profile', { fullName, phone });
      setProfile(data.profile);
      setProfileMsg('Profile details saved successfully.');
    } catch (err) {
      setProfileErr(err.response?.data?.message || 'Failed to update profile.');
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwdMsg('');
    setPwdErr('');
    try {
      const { data } = await apiClient.patch('/auth/change-password', {
        currentPassword,
        newPassword,
      });
      setStoredTokens({ accessToken: data.accessToken, refreshToken: data.refreshToken });
      setCurrentPassword('');
      setNewPassword('');
      setPwdMsg('Password changed successfully.');
    } catch (err) {
      setPwdErr(err.response?.data?.message || 'Failed to change password.');
    }
  };

  return (
    <Layout>
      <div className="page-header">
        <div>
          <h1 className="page-title">Welcome, {profile?.fullName || user?.email}</h1>
          <p className="page-subtitle">Employee Self-Service Portal</p>
        </div>
        <StatusBadge status={user?.status} />
      </div>

      {!profile?.fullName && (
        <div className="alert alert-info">
          Your profile is incomplete. Please enter your <strong>Full Name</strong> below to complete your profile.
        </div>
      )}

      <div className="dashboard-grid">
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
            <UserCheck size={18} color="var(--primary)" />
            <h2 style={{ margin: 0, fontSize: 16 }}>Employment & Profile Details</h2>
          </div>

          <div className="form-grid" style={{ marginBottom: 18 }}>
            <div>
              <div className="kpi-label">Employee Code</div>
              <strong>{profile?.employeeCode || '—'}</strong>
            </div>
            <div>
              <div className="kpi-label">Work Email</div>
              <strong>{user?.email}</strong>
            </div>
            <div>
              <div className="kpi-label">Department</div>
              <strong>{profile?.department || '—'}</strong>
            </div>
            <div>
              <div className="kpi-label">Designation</div>
              <strong>{profile?.designation || '—'}</strong>
            </div>
            <div>
              <div className="kpi-label">Date of Joining</div>
              <strong>
                {profile?.dateOfJoining
                  ? new Date(profile.dateOfJoining).toLocaleDateString()
                  : '—'}
              </strong>
            </div>
          </div>

          {profileErr && <div className="alert alert-error">{profileErr}</div>}
          {profileMsg && <div className="alert alert-success">{profileMsg}</div>}

          <form onSubmit={handleUpdateProfile}>
            <div className="form-group">
              <label htmlFor="fullName">Full Name *</label>
              <input
                id="fullName"
                className="input"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Enter your full name"
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="phone">Phone Number (10 digits)</label>
              <input
                id="phone"
                type="tel"
                inputMode="numeric"
                maxLength={10}
                className="input"
                value={phone}
                onChange={(e) => setPhone(sanitizePhoneDigits(e.target.value))}
                placeholder="10-digit phone number"
              />
            </div>
            <button type="submit" className="btn btn-primary">
              <Save size={15} />
              <span>Save Profile</span>
            </button>
          </form>
        </div>

        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
            <KeyRound size={18} color="var(--primary)" />
            <h2 style={{ margin: 0, fontSize: 16 }}>Change Password</h2>
          </div>

          {pwdErr && <div className="alert alert-error">{pwdErr}</div>}
          {pwdMsg && <div className="alert alert-success">{pwdMsg}</div>}

          <form onSubmit={handleChangePassword}>
            <div className="form-group">
              <label htmlFor="current-password">Current Password</label>
              <PasswordInput
                id="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="new-password">New Password (min 8 chars)</label>
              <PasswordInput
                id="new-password"
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-secondary">
              Update Password
            </button>
          </form>
        </div>
      </div>
    </Layout>
  );
}
