import React from 'react';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import type { SprintSummary } from '../../api/dashboardApi';

interface AppShellProps {
    children: React.ReactNode;
    activePage: string;
    projectName: string;
    userName: string;
    userRole: string;
    userInitials: string;
    notificationCount: number;
    searchValue: string;
    sprint: SprintSummary;
    onSearchChange: (value: string) => void;
    onNavigate: (page: string) => void;
}

export const AppShell: React.FC<AppShellProps> = ({
    children,
    activePage,
    projectName,
    userName,
    userRole,
    userInitials,
    notificationCount,
    searchValue,
    sprint,
    onSearchChange,
    onNavigate,
}) => {
    return (
        <div className="ff-app-shell">
            <div className="ff-shell-body">
                <Sidebar activePage={activePage} sprint={sprint} onNavigate={onNavigate} />
                <div className="ff-content-shell">
                    <Header
                        projectName={projectName}
                        userName={userName}
                        userRole={userRole}
                        userInitials={userInitials}
                        notificationCount={notificationCount}
                        searchValue={searchValue}
                        onSearchChange={onSearchChange}
                    />
                    <main className="ff-main-content">
                        {children}
                    </main>
                </div>
            </div>
        </div>
    );
};
