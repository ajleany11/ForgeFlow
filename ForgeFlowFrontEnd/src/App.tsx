import React, { useEffect, useState } from 'react';
import { AppShell } from './components/AppShell/AppShell';
import { Login } from './components/Login';
import api from './api/api';

const App: React.FC = () => {
  const [token, setToken] = useState<string | null>(localStorage.getItem('authToken'));

  useEffect(() => {
    if (token) {
      // Automatically attach token validation onto every outbound axios request
      api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      localStorage.setItem('authToken', token);
    } else {
      delete api.defaults.headers.common['Authorization'];
      localStorage.removeItem('authToken');
    }
  }, [token]);

  const handleLogin = (newToken: string) => setToken(newToken);
  const handleLogout = () => setToken(null);

  if (!token) {
    return <Login onLogin={handleLogin} />;
  }

  return (
    <AppShell>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
        <h1>Welcome to the Dashboard</h1>
        <button onClick={handleLogout} style={{ padding: '8px 15px', background: '#dc3545', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>
          Log Out
        </button>
      </div>
      <p>This central layout content updates depending on the active route view.</p>
    </AppShell>
  );
}

  

export default App;
