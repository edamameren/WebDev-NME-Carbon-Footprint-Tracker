import { NavLink } from 'react-router-dom';

export function Navbar() {
  return (
    <header className="site-header">
      <nav className="site-nav" aria-label="Main navigation">
        <NavLink to="/" className="brand-link" aria-label="Groundwork home">
          <span className="brand-mark" aria-hidden="true">
            <svg className="brand-mark__atom" viewBox="0 0 36 36" focusable="false">
              <path className="brand-mark__bonds" d="M18 18V4m0 14-12-8m12 8 12-8m-12 8v14" />
              <circle className="brand-mark__center" cx="18" cy="18" r="8.5" />
              <text className="brand-mark__carbon" x="18" y="18">C</text>
              <g className="brand-mark__satellites">
                <circle cx="18" cy="4" r="2.7" />
                <circle cx="6" cy="10" r="2.7" />
                <circle cx="30" cy="10" r="2.7" />
                <circle cx="18" cy="32" r="2.7" />
              </g>
            </svg>
          </span>
          <span className="brand-copy">
            <span className="brand-name">Groundwork</span>
            <span className="brand-caption">Impact journal</span>
          </span>
        </NavLink>
        <div className="nav-links">
          <NavLink to="/" end className={({ isActive }) => isActive ? 'nav-link nav-link--active' : 'nav-link'}>Overview</NavLink>
          <NavLink to="/log" className={({ isActive }) => isActive ? 'nav-link nav-link--active' : 'nav-link'}>Log a Habit</NavLink>
          <NavLink to="/analytics" className={({ isActive }) => isActive ? 'nav-link nav-link--active' : 'nav-link'}>Analytics</NavLink>
        </div>
      </nav>
    </header>
  );
}