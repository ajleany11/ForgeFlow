import React from 'react';

type HeaderProps = {
  projectName: string;
  userName: string;
  userRole: string;
  userInitials: string;
  notificationCount: number;
  searchValue: string;
  onSearchChange: (value: string) => void;
};

export const Header: React.FC<HeaderProps> = ({
  projectName,
  userName,
  userRole,
  userInitials,
  notificationCount,
  searchValue,
  onSearchChange,
}) => {
  return (
    <header className="ff-header">
      <div className="ff-project-picker">
        <span className="ff-project-icon">P</span>
        <strong>{projectName || 'No project selected'}</strong>
        <span className="ff-chevron">v</span>
      </div>

      <div className="ff-header-search">
        <span aria-hidden="true">Search</span>
        <input
          type="search"
          placeholder="Search anything..."
          aria-label="Search anything"
          value={searchValue}
          onChange={(event) => onSearchChange(event.target.value)}
        />
      </div>

      <div className="ff-header-actions">
        <button type="button" aria-label="Notifications" className="ff-icon-button">
          N
          {notificationCount > 0 && <span className="ff-notification-badge">{notificationCount}</span>}
        </button>
        <button type="button" aria-label="Help" className="ff-icon-button">?</button>
        <div className="ff-header-user">
          <span className="ff-user-avatar">{userInitials}</span>
          <div>
            <strong>{userName}</strong>
            <span>{userRole}</span>
          </div>
          <span className="ff-chevron">v</span>
        </div>
      </div>
    </header>
  );
};
