import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, Clock, ShieldAlert, UserCheck, UserPlus, Users } from 'lucide-react';
import apiClient from '../../api/client';
import Layout from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import { useAuth } from '../../context/AuthContext';

export default function AdminHomePage() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    apiClient
      .get('/admin/dashboard')
      .then(({ data }) => {
        if (mounted) setDashboard(data);
      })
      .catch((err) => {
        if (mounted) setError(err.response?.data?.message || 'Failed to load dashboard.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const stats = dashboard?.stats || {
    totalEmployees: 0,
    activeCount: 0,
    invitedCount: 0,
    suspendedCount: 0,
  };

  return (
    <Layout>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            Welcome back, {profile?.fullName || 'Super Admin'}
          </h1>
          <p className="page-subtitle">
            Super Admin Homescreen — Organization overview & employee onboarding
          </p>
        </div>

        <Link to="/admin/employees?invite=1" className="btn btn-primary">
          <UserPlus size={16} />
          <span>Invite Employee</span>
        </Link>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="center-spinner">Loading homescreen metrics...</div>
      ) : (
        <>
          <div className="kpi-grid">
            <div className="card kpi-card">
              <div>
                <div className="kpi-label">Total Employees</div>
                <div className="kpi-value">{stats.totalEmployees}</div>
              </div>
              <div className="kpi-icon" style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}>
                <Users size={22} />
              </div>
            </div>

            <div className="card kpi-card">
              <div>
                <div className="kpi-label">Active Employees</div>
                <div className="kpi-value">{stats.activeCount}</div>
              </div>
              <div className="kpi-icon" style={{ background: 'var(--success-soft)', color: 'var(--success)' }}>
                <UserCheck size={22} />
              </div>
            </div>

            <div className="card kpi-card">
              <div>
                <div className="kpi-label">Pending Invites</div>
                <div className="kpi-value">{stats.invitedCount}</div>
              </div>
              <div className="kpi-icon" style={{ background: 'var(--warning-soft)', color: 'var(--warning)' }}>
                <Clock size={22} />
              </div>
            </div>

            <div className="card kpi-card">
              <div>
                <div className="kpi-label">Suspended</div>
                <div className="kpi-value">{stats.suspendedCount}</div>
              </div>
              <div className="kpi-icon" style={{ background: 'var(--danger-soft)', color: 'var(--danger)' }}>
                <ShieldAlert size={22} />
              </div>
            </div>
          </div>

          <div className="dashboard-grid">
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <h2 style={{ margin: 0, fontSize: 16 }}>Recently Invited / Added Employees</h2>
                <Link to="/admin/employees" style={{ fontSize: 13, color: 'var(--primary)', fontWeight: 500 }}>
                  View all →
                </Link>
              </div>

              {dashboard?.recentEmployees?.length ? (
                <div className="table-wrapper">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Employee</th>
                        <th>Department</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dashboard.recentEmployees.map((emp) => (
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
                            <div style={{ fontWeight: 600 }}>
                              {emp.fullName || (
                                <span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>
                                  Profile pending
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                              {emp.employeeCode} · {emp.email}
                            </div>
                          </td>
                          <td>{emp.department || '—'}</td>
                          <td>
                            <StatusBadge status={emp.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>
                  No employees added yet. Click “Invite Employee” to onboard your first team member.
                </p>
              )}
            </div>

            <div className="card">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                <Building2 size={18} color="var(--primary)" />
                <h2 style={{ margin: 0, fontSize: 16 }}>Departments</h2>
              </div>

              {dashboard?.departments?.length ? (
                dashboard.departments.map((dept) => (
                  <div key={dept.department} className="dept-row">
                    <span>{dept.department}</span>
                    <strong>{dept.count}</strong>
                  </div>
                ))
              ) : (
                <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>
                  Department distribution will appear once employees are added.
                </p>
              )}
            </div>
          </div>
        </>
      )}
    </Layout>
  );
}
