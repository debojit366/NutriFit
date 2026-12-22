import { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity, Bell, Dumbbell, LayoutGrid, Leaf, LogOut, Menu, MessageCircle,
  Settings, Shield, Utensils, X
} from 'lucide-react';
import { useAuth } from '../../context/useAuth';

const navigation = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutGrid },
  { label: 'Meal plans', href: '/diet', icon: Utensils },
  { label: 'Exercise', href: '/exercise', icon: Dumbbell },
  { label: 'Health tracker', href: '/health', icon: Activity },
  { label: 'Reminders', href: '/reminders', icon: Bell },
  { label: 'Assistant', href: '/chat', icon: MessageCircle }
];
const admin = { label: 'Admin', href: '/admin', icon: Shield };
const profile = { label: 'Profile', href: '/profile', icon: Settings };

export default function Navbar() {
  const [menuLocation, setMenuLocation] = useState(null);
  const { user, logout, isAdmin } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const open = menuLocation === location.key;
  const links = isAdmin ? [...navigation, admin, profile] : [...navigation, profile];
  const page = links.find(link => location.pathname === link.href ||
    location.pathname.startsWith(link.href + '/'))?.label ?? 'NutriFit';
  const initial = user?.name?.trim().charAt(0).toUpperCase() || 'N';

  const signOut = () => {
    logout();
    navigate('/login');
  };

  return (
    <>
      <header className="workspace-header">
        <button type="button" className="workspace-menu icon-button" aria-controls="workspace-navigation"
          aria-expanded={open} aria-label={open ? 'Close navigation' : 'Open navigation'}
          onClick={() => setMenuLocation(open ? null : location.key)}>
          {open ? <X size={21} /> : <Menu size={21} />}
        </button>
        <span className="workspace-page">{page}</span>
        <div className="workspace-header-actions">
          <Link className="icon-button" to="/reminders" aria-label="Reminders"><Bell size={19} /></Link>
          <Link className="workspace-avatar" to="/profile" aria-label="Your profile">{initial}</Link>
        </div>
      </header>
      <aside className={open ? 'workspace-sidebar is-open' : 'workspace-sidebar'}
        id="workspace-navigation" onKeyDown={event => {
          if (event.key === 'Escape') {
            setMenuLocation(null);
            document.querySelector('.workspace-menu')?.focus();
          }
        }}>
        <Link className="workspace-brand" to="/dashboard" onClick={() => setMenuLocation(null)}>
          <span className="brand-symbol"><Leaf size={22} strokeWidth={2.2} /></span>
          <span>NutriFit</span>
        </Link>
        <nav aria-label="Main navigation" className="workspace-nav">
          {links.map(({ label, href, icon: Icon }) => (
            <NavLink key={href} to={href} onClick={() => setMenuLocation(null)} className="workspace-nav-link">
              <Icon size={19} strokeWidth={1.8} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="workspace-account">
          <Link to="/profile" className="workspace-account-link" onClick={() => setMenuLocation(null)}>
            <span className="workspace-avatar" aria-hidden="true">{initial}</span>
            <span>{user?.name || 'My account'}</span>
          </Link>
          <button type="button" className="icon-button" onClick={signOut} aria-label="Sign out">
            <LogOut size={18} />
          </button>
        </div>
      </aside>
    </>
  );
}
