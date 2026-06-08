import React from 'react';

export const Sidebar: React.FC = () => {
    return (
        <aside style={{ width: '240px', background: '#f4f4f9', borderRight: '1px solid #ddd', padding: '20px' }}> 
            <nav style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <a href="#dashboard">Dashboard</a>
                <a href="#settings">Settings</a>
            </nav>
        </aside>
    );
};