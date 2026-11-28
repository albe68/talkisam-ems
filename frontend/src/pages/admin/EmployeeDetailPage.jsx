import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Copy, Edit2, MailCheck, Trash2, UserCircle2, X } from 'lucide-react';
import apiClient from '../../api/client';
import Layout from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import {
  sanitizePhoneDigits,
  validateEmailInput,
  validatePhoneInput,
} from '../../utils/validators';

export default function EmployeeDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [inviteUrl, setInviteUrl] = useState('');

  const [editOpen, setEditOpen] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    department: '',
    designation: '',
    phone: '',
    dateOfJoining: '',
    status: 'ACTIVE',
  });
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState('');

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const fetchEmployee = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await apiClient.get(`/admin/employees/${id}`);
      setEmployee(data.employee);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load employee details.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchEmployee();
  }, [fetchEmployee]);

  const openEdit = () => {
    if (!employee) return;
    setForm({
      fullName: employee.fullName || '',
      email: employee.email || '',
      department: employee.department || '',
      designation: employee.designation || '',
      phone: employee.phone || '',
      dateOfJoining: employee.dateOfJoining
        ? new Date(employee.dateOfJoining).toISOString().slice(0, 10)
        : '',
      status: employee.status || 'ACTIVE',
    });
    setModalError('');
    setEditOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setModalError('');
    setFeedback('');

    const emailErr = validateEmailInput(form.email);
    if (emailErr) {
      setModalError(emailErr);
      return;
    }

    const phoneErr = validatePhoneInput(form.phone);
    if (phoneErr) {
      setModalError(phoneErr);
      return;
    }

    setSaving(true);
    try {
      const { data } = await apiClient.put(`/admin/employees/${id}`, form);
      setEmployee(data.employee);
      setEditOpen(false);
      setFeedback('Employee details updated.');
    } catch (err) {
      setModalError(err.response?.data?.message || 'Unable to update employee.');
    } finally {
      setSaving(false);
    }
  };

  const handleResendInvite = async () => {
    setError('');
    setFeedback('');
    try {
      const { data } = await apiClient.post(`/admin/employees/${id}/resend-invite`);
      setInviteUrl(data.inviteUrl);
      setFeedback('Fresh invite link generated.');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not regenerate invite.');
    }
  };

  const handleDelete = async () => {
    setDeleteError('');
    try {
      await apiClient.delete(`/admin/employees/${id}`);
      navigate('/admin/employees', { replace: true });
    } catch (err) {
      setDeleteError(err.response?.data?.message || 'Unable to delete employee.');
    }
  };

  const copyInviteUrl = async () => {
    if (!inviteUrl) return;
    await navigator.clipboard.writeText(inviteUrl);
    setFeedback('Invite link copied to clipboard.');
  };

  return (
    <Layout>
      <div style={{ marginBottom: 16 }}>
        <Link to="/admin/employees" className="btn btn-secondary btn-sm">
          <ArrowLeft size={14} />
          <span>Back to Employees</span>
        </Link>
      </div>

      {loading ? (
        <div className="center-spinner">Loading employee details...</div>
      ) : error && !employee ? (
        <div className="alert alert-error">{error}</div>
      ) : (
        <>
          <div className="page-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div
                className="kpi-icon"
                style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}
              >
                <UserCircle2 size={24} />
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <h1 className="page-title">
                    {employee.fullName || 'Profile pending'}
                  </h1>
                  <StatusBadge status={employee.status} />
                </div>
                <p className="page-subtitle">
                  {employee.employeeCode} · {employee.email}
                </p>
              </div>
            </div>

            <div className="actions-row">
              {employee.status === 'INVITED' && (
                <button type="button" className="btn btn-secondary" onClick={handleResendInvite}>
                  <MailCheck size={16} />
                  <span>Resend Invite</span>
                </button>
              )}
              <button type="button" className="btn btn-primary" onClick={openEdit}>
                <Edit2 size={16} />
                <span>Edit</span>
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => {
                  setDeleteError('');
                  setDeleteOpen(true);
                }}
              >
                <Trash2 size={16} />
                <span>Delete</span>
              </button>
            </div>
          </div>

          {error && <div className="alert alert-error">{error}</div>}
          {feedback && <div className="alert alert-success">{feedback}</div>}

          {inviteUrl && (
            <div className="alert alert-info">
              <strong>Shareable One-Time Invite Link:</strong>
              <div className="copy-box">
                <input type="text" readOnly value={inviteUrl} />
                <button type="button" className="btn btn-secondary btn-sm" onClick={copyInviteUrl}>
                  <Copy size={14} />
                  <span>Copy</span>
                </button>
              </div>
            </div>
          )}

          <div className="card">
            <h2 style={{ marginTop: 0, marginBottom: 18, fontSize: 16 }}>
              Employee Record Overview
            </h2>

            <div className="form-grid" style={{ gap: 20 }}>
              <div>
                <div className="kpi-label">Employee Code</div>
                <strong>{employee.employeeCode}</strong>
              </div>
              <div>
                <div className="kpi-label">Full Name</div>
                <strong>{employee.fullName || 'Not set yet (pending employee completion)'}</strong>
              </div>
              <div>
                <div className="kpi-label">Work Email</div>
                <strong>{employee.email}</strong>
              </div>
              <div>
                <div className="kpi-label">Account Status</div>
                <div>
                  <StatusBadge status={employee.status} />
                </div>
              </div>
              <div>
                <div className="kpi-label">Department</div>
                <strong>{employee.department || '—'}</strong>
              </div>
              <div>
                <div className="kpi-label">Designation</div>
                <strong>{employee.designation || '—'}</strong>
              </div>
              <div>
                <div className="kpi-label">Phone</div>
                <strong>{employee.phone || '—'}</strong>
              </div>
              <div>
                <div className="kpi-label">Date of Joining</div>
                <strong>
                  {employee.dateOfJoining
                    ? new Date(employee.dateOfJoining).toLocaleDateString()
                    : '—'}
                </strong>
              </div>
              <div>
                <div className="kpi-label">Last Login</div>
                <strong>
                  {employee.lastLoginAt
                    ? new Date(employee.lastLoginAt).toLocaleString()
                    : 'Never logged in'}
                </strong>
              </div>
              <div>
                <div className="kpi-label">Invited On</div>
                <strong>
                  {employee.createdAt ? new Date(employee.createdAt).toLocaleString() : '—'}
                </strong>
              </div>
            </div>
          </div>
        </>
      )}

      {editOpen && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-header">
              <h2 style={{ margin: 0, fontSize: 18 }}>Edit Employee</h2>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setEditOpen(false)}
              >
                <X size={16} />
              </button>
            </div>

            {modalError && <div className="alert alert-error">{modalError}</div>}

            <form onSubmit={handleSave}>
              <div className="form-grid">
                <div className="form-group">
                  <label>Full Name</label>
                  <input
                    className="input"
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Work Email *</label>
                  <input
                    type="email"
                    className="input"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Department</label>
                  <input
                    className="input"
                    value={form.department}
                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Designation</label>
                  <input
                    className="input"
                    value={form.designation}
                    onChange={(e) => setForm({ ...form, designation: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Phone (10 digits)</label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="10-digit phone number"
                    className="input"
                    value={form.phone}
                    onChange={(e) =>
                      setForm({ ...form, phone: sanitizePhoneDigits(e.target.value) })
                    }
                  />
                </div>
                <div className="form-group">
                  <label>Date of Joining</label>
                  <input
                    type="date"
                    className="input"
                    value={form.dateOfJoining}
                    onChange={(e) => setForm({ ...form, dateOfJoining: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Account Status</label>
                <select
                  className="select"
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="INVITED">INVITED</option>
                  <option value="SUSPENDED">SUSPENDED</option>
                </select>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setEditOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteOpen && employee && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 420 }}>
            <h2 style={{ marginTop: 0, fontSize: 18 }}>Delete Employee?</h2>
            {deleteError && <div className="alert alert-error">{deleteError}</div>}
            <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>
              This will permanently remove{' '}
              <strong>{employee.fullName || employee.email}</strong> ({employee.email}) and revoke
              all active sessions.
            </p>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setDeleteOpen(false)}
              >
                Cancel
              </button>
              <button type="button" className="btn btn-danger" onClick={handleDelete}>
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
