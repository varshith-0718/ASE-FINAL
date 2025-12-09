import React from 'react';
import './SidebarLayout.css';

export default function SidebarLayout({ active, onNavigate, children }) {
  return (
    <div className="lf-root">
      <aside className="lf-sidebar">
        <div className="lf-logo">Live Feedback</div>
        <nav className="lf-nav">
          <button
            className={active === 'submit' ? 'lf-nav-item lf-nav-item--active' : 'lf-nav-item'}
            onClick={() => onNavigate('submit')}
          >
            Submit Feedback
          </button>
          <button
            className={active === 'history' ? 'lf-nav-item lf-nav-item--active' : 'lf-nav-item'}
            onClick={() => onNavigate('history')}
          >
            Recent Feedback
          </button>
        </nav>
      </aside>
      <main className="lf-main">{children}</main>
    </div>
  );
}