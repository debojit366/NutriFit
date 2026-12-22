import { Outlet } from 'react-router-dom';
import Navbar from './Navbar';

export default function Layout() {
  return (
    <div className="workspace">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <Navbar />
      <main id="main-content" className="workspace-main" tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  );
}
