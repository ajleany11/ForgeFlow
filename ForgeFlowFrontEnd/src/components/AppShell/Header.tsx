import React, { useEffect, useRef, useState } from 'react';
import type { Activity, ProjectInvitation } from '../../api/dashboardApi';

type HeaderProps = {
  projectName: string;
  userName: string;
  userRole: string;
  userInitials: string;
  notificationCount: number;
  notifications: Activity[];
  pendingInvitations: ProjectInvitation[];
  searchValue: string;
  onRespondInvitation: (invitationId: number, responseAction: 'accept' | 'decline') => void;
  onSearchChange: (value: string) => void;
};

export const Header: React.FC<HeaderProps> = ({
  projectName,
  userName,
  userRole,
  userInitials,
  notificationCount,
  notifications,
  pendingInvitations,
  searchValue,
  onRespondInvitation,
  onSearchChange,
}) => {
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const notificationsRef = useRef<HTMLDivElement | null>(null);
  const visibleNotifications = notifications.slice(0, 6);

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
            {notificationCount > 0 && <span className="ff-notification-badge">{notificationCount}</span>}
          </button>
          {isNotificationsOpen && (
            <section className="ff-notifications-panel" aria-label="Notifications">
              <div className="ff-notifications-panel-header">
                <strong>Notifications</strong>
                <span>{notificationCount} new</span>
              </div>
              <div className="ff-notifications-list">
                {pendingInvitations.map((invitation) => (
                  <article className="ff-notification-item ff-invitation-item" key={invitation.id}>
                    <span className="ff-avatar ff-avatar-small">IN</span>
                    <div>
                      <p><strong>{invitation.project_name}</strong> invited you as {invitation.role_display}</p>
                      <span>{invitation.invited_by_username ? `From ${invitation.invited_by_username}` : 'Project invitation'}</span>
                      <div className="ff-invitation-actions">
                        <button type="button" onClick={() => onRespondInvitation(invitation.id, 'accept')}>Accept</button>
                        <button type="button" onClick={() => onRespondInvitation(invitation.id, 'decline')}>Decline</button>
                      </div>
                    </div>
                    <span className="ff-tag purple">Invite</span>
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
                )) : pendingInvitations.length === 0 ? (
                  <div className="ff-notification-empty">No notifications yet.</div>
                ) : null}
              </div>
            </section>
          )}
        </div>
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
