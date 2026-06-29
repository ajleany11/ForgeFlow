import React, { useEffect, useRef, useState } from 'react';
import type { Activity, ProjectInvitation, ProjectSummary } from '../../api/dashboardApi';
import type { RememberedAccount } from '../../api/accountsStorage';

type HeaderProps = {
  projectName: string;
  projects: ProjectSummary[];
  currentProjectSlug: string;
  isSwitchingProject: boolean;
  onSwitchProject: (projectSlug: string) => Promise<void>;
  onOpenCreateProject: () => void;
  userName: string;
  userRole: string;
  userInitials: string;
  accounts: RememberedAccount[];
  currentUsername: string;
  onSwitchAccount: (account: RememberedAccount) => void;
  onAddAccount: () => void;
  onLogout: () => void;
  notificationCount: number;
  notifications: Activity[];
  pendingInvitations: ProjectInvitation[];
  onRespondInvitation: (invitationId: number, action: 'accept' | 'decline') => void;
  searchValue: string;
  onSearchChange: (value: string) => void;
};

export const Header: React.FC<HeaderProps> = ({
  projectName,
  projects,
  currentProjectSlug,
  isSwitchingProject,
  onSwitchProject,
  onOpenCreateProject,
  userName,
  userRole,
  userInitials,
  accounts,
  currentUsername,
  onSwitchAccount,
  onAddAccount,
  onLogout,
  notificationCount,
  notifications,
  pendingInvitations,
  onRespondInvitation,
  searchValue,
  onSearchChange,
}) => {
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const notificationsRef = useRef<HTMLDivElement | null>(null);
  const [isProjectMenuOpen, setIsProjectMenuOpen] = useState(false);
  const projectMenuRef = useRef<HTMLDivElement | null>(null);
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);
  const visibleNotifications = notifications.slice(0, 6);
  const totalNotificationCount = notificationCount + pendingInvitations.length;

  useEffect(() => {
    if (!isNotificationsOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (notificationsRef.current?.contains(event.target as Node)) return;
      setIsNotificationsOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsNotificationsOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isNotificationsOpen]);

  useEffect(() => {
    if (!isProjectMenuOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (projectMenuRef.current?.contains(event.target as Node)) return;
      setIsProjectMenuOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsProjectMenuOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isProjectMenuOpen]);

  const handleSwitchProject = async (projectSlug: string) => {
    if (!projectSlug || projectSlug === currentProjectSlug || isSwitchingProject) return;

    try {
      await onSwitchProject(projectSlug);
      setIsProjectMenuOpen(false);
    } catch {
      // App owns the dashboard error banner for project switch failures.
    }
  };

  const handleOpenCreateProject = () => {
    setIsProjectMenuOpen(false);
    onOpenCreateProject();
  };

  useEffect(() => {
    if (!isAccountMenuOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (accountMenuRef.current?.contains(event.target as Node)) return;
      setIsAccountMenuOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsAccountMenuOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isAccountMenuOpen]);

  const handleSwitchAccount = (account: RememberedAccount) => {
    setIsAccountMenuOpen(false);
    if (account.username === currentUsername) return;
    onSwitchAccount(account);
  };

  const handleAddAccount = () => {
    setIsAccountMenuOpen(false);
    onAddAccount();
  };

  const handleLogout = () => {
    setIsAccountMenuOpen(false);
    onLogout();
  };

  return (
    <header className="ff-header">
      <div className="ff-project-picker" ref={projectMenuRef}>
        <button
          type="button"
          className="ff-project-picker-trigger"
          aria-expanded={isProjectMenuOpen}
          aria-haspopup="true"
          onClick={() => setIsProjectMenuOpen((isOpen) => !isOpen)}
        >
          <span className="ff-project-icon">P</span>
          <strong>{projectName || 'No project selected'}</strong>
          <span className="ff-chevron">v</span>
        </button>
        {isProjectMenuOpen && (
          <section className="ff-header-project-menu" aria-label="Switch or create project">
            <div className="ff-header-project-menu-header">
              <strong>Projects</strong>
              <span>{projects.length} available</span>
            </div>
            <button type="button" className="ff-header-project-menu-create" onClick={handleOpenCreateProject}>
              <span aria-hidden="true">+</span> Create new project
            </button>
            <div className="ff-header-project-menu-list">
              {projects.length > 0 ? projects.map((availableProject) => {
                const isActiveProject = availableProject.slug === currentProjectSlug;
                const secondaryText = availableProject.description || availableProject.slug;

                return (
                  <button
                    className={isActiveProject ? 'ff-header-project-menu-item active' : 'ff-header-project-menu-item'}
                    disabled={isActiveProject || isSwitchingProject}
                    key={availableProject.slug}
                    type="button"
                    onClick={() => void handleSwitchProject(availableProject.slug)}
                  >
                    <span className="ff-header-project-menu-initial">{availableProject.name.slice(0, 1).toUpperCase() || 'P'}</span>
                    <span>
                      <strong>{availableProject.name}</strong>
                      <small>{secondaryText}</small>
                    </span>
                    {isActiveProject && <em>Current</em>}
                  </button>
                );
              }) : (
                <div className="ff-header-project-menu-empty">No projects available.</div>
              )}
            </div>
          </section>
        )}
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
        <div className="ff-notifications-menu" ref={notificationsRef}>
          <button
            type="button"
            aria-expanded={isNotificationsOpen}
            aria-label="Notifications"
            className="ff-icon-button ff-notification-button"
            onClick={() => setIsNotificationsOpen((isOpen) => !isOpen)}
          >
            <span className="ff-notification-mark" aria-hidden="true">N</span>
            <span className="ff-notification-label">Notifications</span>
            {totalNotificationCount > 0 && <span className="ff-notification-badge">{totalNotificationCount}</span>}
          </button>
          {isNotificationsOpen && (
            <section className="ff-notifications-panel" aria-label="Notifications">
              <div className="ff-notifications-panel-header">
                <strong>Notifications</strong>
                <span>{totalNotificationCount} new</span>
              </div>
              <div className="ff-notifications-list">
                {pendingInvitations.map((invitation) => (
                  <article className="ff-notification-item ff-invite-item" key={`invite-${invitation.id}`}>
                    <span className="ff-avatar ff-avatar-small" style={{ background: '#6546d8' }}>
                      {invitation.project_name.slice(0, 2).toUpperCase()}
                    </span>
                    <div>
                      <p>
                        <strong>{invitation.invited_by_username || 'Someone'}</strong> invited you to{' '}
                        <strong>{invitation.project_name}</strong> as {invitation.role_display}
                      </p>
                      <div className="ff-invite-actions">
                        <button
                          type="button"
                          className="ff-button ff-button-primary ff-button-small"
                          onClick={() => onRespondInvitation(invitation.id, 'accept')}
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          className="ff-button ff-button-small"
                          onClick={() => onRespondInvitation(invitation.id, 'decline')}
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
                {visibleNotifications.length > 0 ? visibleNotifications.map((activity) => (
                  <article className="ff-notification-item" key={`${activity.name}-${activity.time}-${activity.action}`}>
                    <span className="ff-avatar ff-avatar-small" style={{ background: activity.color }}>{activity.avatar}</span>
                    <div>
                      <p><strong>{activity.name}</strong> {activity.action}</p>
                      <span>{activity.time}</span>
                    </div>
                    <span className={`ff-tag ${activity.tagTone}`}>{activity.tag}</span>
                  </article>
                )) : pendingInvitations.length === 0 && (
                  <div className="ff-notification-empty">No notifications yet.</div>
                )}
              </div>
            </section>
          )}
        </div>
        <button type="button" aria-label="Help" className="ff-icon-button">?</button>
        <div className="ff-header-user" ref={accountMenuRef}>
          <button
            type="button"
            className="ff-header-user-trigger"
            aria-expanded={isAccountMenuOpen}
            aria-haspopup="true"
            onClick={() => setIsAccountMenuOpen((isOpen) => !isOpen)}
          >
            <span className="ff-user-avatar">{userInitials}</span>
            <div>
              <strong>{userName}</strong>
              <span>{userRole}</span>
            </div>
            <span className="ff-chevron">v</span>
          </button>
          {isAccountMenuOpen && (
            <section className="ff-header-account-menu" aria-label="Switch account or log out">
              <div className="ff-header-account-menu-header">
                <strong>Accounts</strong>
                <span>{accounts.length} remembered</span>
              </div>
              <div className="ff-header-account-menu-list">
                {accounts.length > 0 ? accounts.map((account) => {
                  const isActiveAccount = account.username === currentUsername;

                  return (
                    <button
                      className={isActiveAccount ? 'ff-header-account-menu-item active' : 'ff-header-account-menu-item'}
                      disabled={isActiveAccount}
                      key={account.username}
                      type="button"
                      onClick={() => handleSwitchAccount(account)}
                    >
                      <span className="ff-header-account-menu-initial">{account.initials || account.username.slice(0, 2).toUpperCase()}</span>
                      <span>
                        <strong>{account.displayName || account.username}</strong>
                        <small>{account.email || account.username}</small>
                      </span>
                      {isActiveAccount && <em>Current</em>}
                    </button>
                  );
                }) : (
                  <div className="ff-header-account-menu-empty">No remembered accounts yet.</div>
                )}
              </div>
              <button type="button" className="ff-header-account-menu-create" onClick={handleAddAccount}>
                <span aria-hidden="true">+</span> Add another account
              </button>
              <button type="button" className="ff-header-account-menu-logout" onClick={handleLogout}>
                Log out
              </button>
            </section>
          )}
        </div>
      </div>
    </header>
  );
};
