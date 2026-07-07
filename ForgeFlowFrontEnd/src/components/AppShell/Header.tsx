import React, { useEffect, useRef, useState } from 'react';
import { BellRing, ChevronDown, ChevronUp, FolderOpen, MailPlus, Plus, Search, UserPlus } from 'lucide-react';
import type { Activity, ProjectInvitation, ProjectSummary } from '../../api/dashboardApi';
import type { RememberedAccount } from '../../api/accountsStorage';
import { searchProject, type SearchResultCategory } from '../../api/searchApi';

type HeaderProps = {
  projectName: string;
  projects: ProjectSummary[];
  currentProjectSlug: string;
  currentProjectId: number | null;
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
  onMarkNotificationsSeen: () => void;
  searchValue: string;
  onSearchChange: (value: string) => void;
  onNavigate: (page: string) => void;
};

export const Header: React.FC<HeaderProps> = ({
  projectName,
  projects,
  currentProjectSlug,
  currentProjectId,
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
  onMarkNotificationsSeen,
  searchValue,
  onSearchChange,
  onNavigate,
}) => {
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const notificationsRef = useRef<HTMLDivElement | null>(null);
  const [isProjectMenuOpen, setIsProjectMenuOpen] = useState(false);
  const projectMenuRef = useRef<HTMLDivElement | null>(null);
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchResults, setSearchResults] = useState<SearchResultCategory[]>([]);
  const searchRef = useRef<HTMLDivElement | null>(null);
  const [seenNotificationCount, setSeenNotificationCount] = useState(0);
  const visibleNotifications = notifications.slice(0, 6);
  const totalNotificationCount = notificationCount + pendingInvitations.length;
  const unseenNotificationCount = Math.max(totalNotificationCount - seenNotificationCount, 0);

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

  const handleToggleNotifications = () => {
    const next = !isNotificationsOpen;
    setIsNotificationsOpen(next);
    if (next) {
      setSeenNotificationCount(totalNotificationCount);
      onMarkNotificationsSeen();
    }
  };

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

  useEffect(() => {
    const query = searchValue.trim();
    const isSearchable = Boolean(currentProjectId) && query.length >= 2;

    const timeoutId = window.setTimeout(async () => {
      if (!currentProjectId || !isSearchable) {
        setSearchResults([]);
        setSearchError(null);
        setIsSearching(false);
        return;
      }

      setIsSearching(true);
      setSearchError(null);
      try {
        const categories = await searchProject(currentProjectId, query);
        setSearchResults(categories);
      } catch {
        setSearchResults([]);
        setSearchError('Unable to search right now.');
      } finally {
        setIsSearching(false);
      }
    }, isSearchable ? 300 : 0);

    return () => window.clearTimeout(timeoutId);
  }, [currentProjectId, searchValue]);

  useEffect(() => {
    if (!isSearchOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (searchRef.current?.contains(event.target as Node)) return;
      setIsSearchOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsSearchOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isSearchOpen]);

  const handleSelectSearchResult = (page: string) => {
    setIsSearchOpen(false);
    onSearchChange('');
    onNavigate(page);
  };

  const showSearchDropdown = isSearchOpen && searchValue.trim().length >= 2;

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
          <span className="ff-project-icon" aria-hidden="true"><FolderOpen size={16} /></span>
          <strong>{projectName || 'No project selected'}</strong>
          <span className="ff-chevron">{isProjectMenuOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}</span>
        </button>
        {isProjectMenuOpen && (
          <section className="ff-header-project-menu" aria-label="Switch or create project">
            <div className="ff-header-project-menu-header">
              <strong>Projects</strong>
              <span>{projects.length} available</span>
            </div>
            <button type="button" className="ff-header-project-menu-create" onClick={handleOpenCreateProject}>
              <Plus size={15} aria-hidden="true" /> Create new project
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

      <div className="ff-header-search" ref={searchRef}>
        <Search size={15} aria-hidden="true" strokeWidth={2} />
        <input
          type="search"
          placeholder="Search models, tasks, discussions, team..."
          aria-label="Search models, tasks, discussions, and team members"
          value={searchValue}
          onFocus={() => setIsSearchOpen(true)}
          onChange={(event) => {
            onSearchChange(event.target.value);
            setIsSearchOpen(true);
          }}
        />
        {showSearchDropdown && (
          <section className="ff-header-search-menu" aria-label="Search results">
            {!currentProjectId ? (
              <div className="ff-header-search-empty">Select a project before searching.</div>
            ) : isSearching ? (
              <div className="ff-header-search-empty">Searching...</div>
            ) : searchError ? (
              <div className="ff-header-search-empty">{searchError}</div>
            ) : searchResults.length === 0 ? (
              <div className="ff-header-search-empty">No matches for "{searchValue.trim()}".</div>
            ) : (
              searchResults.map((category) => (
                <div className="ff-header-search-category" key={category.key}>
                  <div className="ff-header-search-category-label">{category.label}</div>
                  {category.results.map((result) => (
                    <button
                      className="ff-header-search-result"
                      key={`${result.kind}-${result.id}`}
                      type="button"
                      onClick={() => handleSelectSearchResult(category.page)}
                    >
                      <strong>{result.label}</strong>
                      <small>{result.detail}</small>
                    </button>
                  ))}
                </div>
              ))
            )}
          </section>
        )}
      </div>

      <div className="ff-header-actions">
        <div className="ff-notifications-menu" ref={notificationsRef}>
          <button
            type="button"
            aria-expanded={isNotificationsOpen}
            aria-label="Notifications"
            className="ff-icon-button ff-notification-button"
            onClick={handleToggleNotifications}
          >
            <span className="ff-notification-mark" aria-hidden="true"><BellRing size={16} /></span>
            <span className="ff-notification-label">Notifications</span>
            {unseenNotificationCount > 0 && <span className="ff-notification-badge">{unseenNotificationCount}</span>}
          </button>
          {isNotificationsOpen && (
            <section className="ff-notifications-panel" aria-label="Notifications">
              <div className="ff-notifications-panel-header">
                <strong>Notifications</strong>
                <span>{totalNotificationCount}</span>
              </div>
              <div className="ff-notifications-list">
                {pendingInvitations.map((invitation) => (
                  <article className="ff-notification-item ff-invite-item" key={`invite-${invitation.id}`}>
                    <span className="ff-avatar ff-avatar-small" style={{ background: '#6546d8' }}>
                      <MailPlus size={14} aria-hidden="true" />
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
              <button
                type="button"
                className="ff-notifications-view-all"
                onClick={() => {
                  setIsNotificationsOpen(false);
                  onNavigate('Activity');
                }}
              >
                View all activity
              </button>
            </section>
          )}
        </div>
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
            <span className="ff-chevron">{isAccountMenuOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}</span>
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
                <UserPlus size={15} aria-hidden="true" /> Add another account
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
