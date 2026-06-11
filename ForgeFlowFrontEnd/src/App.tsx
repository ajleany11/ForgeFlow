import React, { useEffect, useState } from 'react';
import { AppShell } from './components/AppShell/AppShell';
import { Login } from './components/Login';
import { Dashboard } from './pages/Dashboard';
import api from './api/api';
import "./App.css";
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
      <Dashboard onLogout={handleLogout} />
    </AppShell>
  );
}

  

export default App;
