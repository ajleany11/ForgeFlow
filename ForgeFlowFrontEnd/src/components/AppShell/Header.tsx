import React from 'react';

export const Header: React.FC = () => {
  return (
    <header className="ff-header">
      <div className="ff-project-picker">
        <span className="ff-project-icon">▣</span>
        <strong>Asset Management System</strong>
        <span className="ff-chevron">⌄</span>
      </div>

      <div className="ff-header-search">
        <span>⌕</span>
        <input type="search" placeholder="Search anything..." aria-label="Search anything" />
      </div>

      <div className="ff-header-actions">
        <button type="button" aria-label="Notifications" className="ff-icon-button">
          ♢
          <span className="ff-notification-badge">3</span>
        </button>
        <button type="button" aria-label="Help" className="ff-icon-button">?</button>
        <div className="ff-header-user">
          <span className="ff-user-avatar">JG</span>
          <div>
            <strong>Jeremy</strong>
            <span>Project Owner</span>
          </div>
          <span className="ff-chevron">⌄</span>
        </div>
      </div>
    </header>
  );
};
