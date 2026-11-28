import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Copy, Edit2, MailCheck, Plus, Search, Trash2, X } from 'lucide-react';
import apiClient from '../../api/client';
import Layout from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import {
  sanitizePhoneDigits,
  validateEmailInput,
  validatePhoneInput,
} from '../../utils/validators';

const EMPTY_FORM = {
  fullName: '',
  email: '',
  department: '',
  designation: '',
  phone: '',
  dateOfJoining: new Date().toISOString().slice(0, 10),
  status: 'ACTIVE',
};

export default function EmployeesPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [employees, setEmployees] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 10, totalPages: 1 });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [latestInviteUrl, setLatestInviteUrl] = useState('');

  const [modalMode, setModalMode] = useState(null); // 'create' | 'edit' | null
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState('');

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteError, setDeleteError] = useState('');

  const fetchEmployees = useCallback(
    async (page = 1) => {
      setLoading(true);
      setError('');
      try {
        const { data } = await apiClient.get('/admin/employees', {
          params: {
            page,
            limit: 10,
            search: search || undefined,
            status: statusFilter || undefined,
          },
        });
        setEmployees(data.data);
        setPagination(data.pagination);
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to load employees.');
      } finally {
        setLoading(false);
      }
    },
    [search, statusFilter]
  );

  useEffect(() => {
    fetchEmployees(1);
  }, [fetchEmployees]);

  useEffect(() => {
    if (searchParams.get('invite') === '1') {
      openCreateModal();
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const openCreateModal = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setModalMode('create');
    setModalError('');
  };

  const openEditModal = (emp) => {
    setForm({
      fullName: emp.fullName || '',
      email: emp.email || '',
      department: emp.department || '',
      designation: emp.designation || '',
      phone: emp.phone || '',
      dateOfJoining: emp.dateOfJoining
        ? new Date(emp.dateOfJoining).toISOString().slice(0, 10)
        : '',
      status: emp.status || 'ACTIVE',
    });
    setEditingId(emp.id);
    setModalMode('edit');
    setModalError('');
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
      if (modalMode === 'create') {
        const payload = {
          fullName: form.fullName,
          email: form.email,
          department: form.department,
          designation: form.designation,
          phone: form.phone,
          dateOfJoining: form.dateOfJoining,
        };
        const { data } = await apiClient.post('/admin/employees', payload);
        setFeedback(
          `Employee ${data.employee.fullName || data.employee.email} (${data.employee.employeeCode}) invited.`
        );
        setLatestInviteUrl(data.inviteUrl || '');
      } else if (modalMode === 'edit') {
        const { data } = await apiClient.put(`/admin/employees/${editingId}`, {
          fullName: form.fullName,
          email: form.email,
          department: form.department,
          designation: form.designation,
          phone: form.phone,
          dateOfJoining: form.dateOfJoining,
          status: form.status,
        });
        setFeedback(`Updated ${data.employee.fullName || data.employee.email}.`);
      }

      setModalMode(null);
      await fetchEmployees(pagination.page);
    } catch (err) {
      setModalError(err.response?.data?.message || 'Unable to save employee. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleResendInvite = async (emp) => {
    setError('');
    setFeedback('');
    try {
      const { data } = await apiClient.post(`/admin/employees/${emp.id}/resend-invite`);
      setLatestInviteUrl(data.inviteUrl);
      setFeedback(`Generated fresh invite link for ${emp.fullName}.`);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not regenerate invite.');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleteError('');
    try {
      await apiClient.delete(`/admin/employees/${deleteTarget.id}`);
      setFeedback(`Deleted ${deleteTarget.fullName || deleteTarget.email}.`);
      setDeleteTarget(null);
      await fetchEmployees(pagination.page);
    } catch (err) {
      setDeleteError(err.response?.data?.message || 'Failed to delete employee.');
    }
  };

  const copyInviteLink = async () => {
    if (!latestInviteUrl) return;
    await navigator.clipboard.writeText(latestInviteUrl);
    setFeedback('Invite link copied to clipboard.');
  };

  return (
    <Layout>
      <div className="page-header">
        <div>
          <h1 className="page-title">Employee Directory</h1>
          <p className="page-subtitle">
            Invite, edit, suspend, or remove employees (only invited employees can log in)
          </p>
        </div>

        <button type="button" className="btn btn-primary" onClick={openCreateModal}>
          <Plus size={16} />
          <span>Add / Invite Employee</span>
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {feedback && <div className="alert alert-success">{feedback}</div>}

      {latestInviteUrl && (
        <div className="alert alert-info">
          <strong>Shareable One-Time Invite Link:</strong>
          <div className="copy-box">
            <input type="text" readOnly value={latestInviteUrl} />
            <button type="button" className="btn btn-secondary btn-sm" onClick={copyInviteLink}>
              <Copy size={14} />
              <span>Copy</span>
            </button>
          </div>
        </div>
      )}

      <div className="card">
        <div className="toolbar">
          <div className="search-box" style={{ position: 'relative' }}>
            <Search
              size={16}
              style={{ position: 'absolute', left: 12, top: 11, color: 'var(--text-muted)' }}
            />
            <input
              type="text"
              className="input"
              style={{ paddingLeft: 36 }}
              placeholder="Search by name, email, code, department..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="select"
            style={{ width: 180 }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INVITED">Invited</option>
            <option value="SUSPENDED">Suspended</option>
          </select>
        </div>

        {loading ? (
          <div className="center-spinner">Loading employees...</div>
        ) : employees.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '24px 0' }}>
            No employees match your filter.
          </p>
        ) : (
          <>
            <div className="table-wrapper">
              <table className="table">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Name & Email</th>
                    <th>Department / Role</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {employees.map((emp) => (
                    <tr
                      key={emp.id}
                      className="clickable-row"
                      tabIndex={0}
                      onClick={() => navigate(`/admin/employees/${emp.id}`)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          navigate(`/admin/employees/${emp.id}`);
                        }
                      }}
                    >
                      <td>
                        <strong>{emp.employeeCode}</strong>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>
                          {emp.fullName || (
                            <span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>
                              Profile pending
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{emp.email}</div>
                      </td>
                      <td>
                        <div>{emp.department || '—'}</div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          {emp.designation || '—'}
                        </div>
                      </td>
                      <td>
                        <StatusBadge status={emp.status} />
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <div className="actions-row">
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditModal(emp);
                            }}
                            title="Edit Employee"
                          >
                            <Edit2 size={14} />
                          </button>

                          {emp.status === 'INVITED' && (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleResendInvite(emp);
                              }}
                              title="Generate New Invite Link"
                            >
                              <MailCheck size={14} />
                              <span>Invite Link</span>
                            </button>
                          )}

                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteError('');
                              setDeleteTarget(emp);
                            }}
                            title="Delete Employee"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pagination">
              <span>
                Showing page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
              </span>
              <div className="actions-row">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={pagination.page <= 1}
                  onClick={() => fetchEmployees(pagination.page - 1)}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => fetchEmployees(pagination.page + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {modalMode && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-header">
              <h2 style={{ margin: 0, fontSize: 18 }}>
                {modalMode === 'create' ? 'Add / Invite Employee' : 'Edit Employee'}
              </h2>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setModalMode(null)}
              >
                <X size={16} />
              </button>
            </div>

            {modalError && <div className="alert alert-error">{modalError}</div>}

            <form onSubmit={handleSave}>
              <div className="form-grid">
                {modalMode === 'edit' && (
                  <div className="form-group">
                    <label>Full Name</label>
                    <input
                      className="input"
                      value={form.fullName}
                      onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    />
                  </div>
                )}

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
                    placeholder="e.g. Engineering"
                    value={form.department}
                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label>Designation</label>
                  <input
                    className="input"
                    placeholder="e.g. Software Engineer"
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

              {modalMode === 'create' ? (
                <div className="alert alert-info" style={{ fontSize: 13, marginBottom: 0 }}>
                  A one-time invitation link (valid for 72 hours) will be generated so the employee can set their own password and activate their account.
                </div>
              ) : (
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
              )}

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setModalMode(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : modalMode === 'create' ? 'Create & Invite' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 420 }}>
            <h2 style={{ marginTop: 0, fontSize: 18 }}>Delete Employee?</h2>
            {deleteError && <div className="alert alert-error">{deleteError}</div>}
            <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>
              This will permanently remove{' '}
              <strong>{deleteTarget.fullName || deleteTarget.email}</strong> (
              {deleteTarget.email}) and revoke all active sessions.
            </p>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </button>
              <button type="button" className="btn btn-danger" onClick={confirmDelete}>
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
