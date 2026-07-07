import React from 'react';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import type { Activity, ProjectInvitation, ProjectSummary, SprintSummary } from '../../api/dashboardApi';
import type { RememberedAccount } from '../../api/accountsStorage';

interface AppShellProps {
    children: React.ReactNode;
    activePage: string;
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
    sprint: SprintSummary;
    onSearchChange: (value: string) => void;
    onNavigate: (page: string) => void;
    onAddSprint: () => void;
}

export const AppShell: React.FC<AppShellProps> = ({
    children,
    activePage,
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
    sprint,
    onSearchChange,
    onNavigate,
    onAddSprint,
}) => {
    return (
        <div className="ff-app-shell">
            <div className="ff-shell-body">
                <Sidebar
                    activePage={activePage}
                    sprint={sprint}
                    currentProjectId={currentProjectId}
                    onNavigate={onNavigate}
                    onAddSprint={onAddSprint}
                />
                <div className="ff-content-shell">
                    <Header
                        projectName={projectName}
                        projects={projects}
                        currentProjectSlug={currentProjectSlug}
                        currentProjectId={currentProjectId}
                        isSwitchingProject={isSwitchingProject}
                        onSwitchProject={onSwitchProject}
                        onOpenCreateProject={onOpenCreateProject}
                        userName={userName}
                        userRole={userRole}
                        userInitials={userInitials}
                        accounts={accounts}
                        currentUsername={currentUsername}
                        onSwitchAccount={onSwitchAccount}
                        onAddAccount={onAddAccount}
                        onLogout={onLogout}
                        notificationCount={notificationCount}
                        notifications={notifications}
                        pendingInvitations={pendingInvitations}
                        onRespondInvitation={onRespondInvitation}
                        onMarkNotificationsSeen={onMarkNotificationsSeen}
                        searchValue={searchValue}
                        onSearchChange={onSearchChange}
                        onNavigate={onNavigate}
                    />
                    <main className="ff-main-content">
                        {children}
                    </main>
                </div>
            </div>
        </div>
    );
};
