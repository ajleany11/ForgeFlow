import React from 'react';
import { Header } from './Header';
import { Sidebar } from './Sidebar';

interface AppShellProps {
    children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ children }) => {
    return (
        <div style={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
            <Header />
            <div style={{ display: 'flex', flex: 1}}>
                <Sidebar />
                <main style={{ flex: 1, padding: '20px', overflowY: 'auto'}}>
                    {children}
                </main>
            </div>
        </div>
    );
};