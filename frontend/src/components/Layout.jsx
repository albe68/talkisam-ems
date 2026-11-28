import { NavLink, useNavigate } from 'react-router-dom';
import { LayoutDashboard, LogOut, ShieldCheck, UserCircle, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Layout({ children }) {
  const { user, profile, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const isSuperAdmin = user?.role === 'super_admin';

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-icon">
            <ShieldCheck size={20} />
          </div>
          <span>Talkisam EMS</span>
        </div>

        <nav className="sidebar-nav">
          {isSuperAdmin ? (
            <>
              <NavLink
                to="/admin"
                end
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              >
                <LayoutDashboard size={18} />
                <span>Homescreen</span>
              </NavLink>
              <NavLink
                to="/admin/employees"
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              >
                <Users size={18} />
                <span>Employees</span>
              </NavLink>
            </>
          ) : (
            <NavLink
              to="/employee"
              end
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              <UserCircle size={18} />
              <span>My Portal</span>
            </NavLink>
          )}
        </nav>

        <div className="sidebar-footer">
          <div className="user-chip">
            <div className="user-chip-name">{profile?.fullName || user?.email}</div>
            <div className="user-chip-role">
              {user?.roleLabel || user?.role} · {profile?.adminCode || profile?.employeeCode || ''}
            </div>
          </div>
          <button type="button" className="btn btn-ghost" onClick={handleLogout}>
            <LogOut size={17} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <main className="main-content">{children}</main>
    </div>
  );
}
