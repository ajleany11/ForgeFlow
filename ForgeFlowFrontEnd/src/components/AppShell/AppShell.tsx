import React from 'react';
import { Header } from './Header';
import { Sidebar } from './Sidebar';

interface AppShellProps {
    children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ children }) => {
    return (
        <div className="ff-app-shell">
            <div className="ff-shell-body">
                <Sidebar />
                <div className="ff-content-shell">
                    <Header />
                    <main className="ff-main-content">
                        {children}
                    </main>
                </div>
            </div>
        </div>
    );
};
