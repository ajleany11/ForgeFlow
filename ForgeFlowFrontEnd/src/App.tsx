import React, { useCallback, useEffect, useState } from 'react';
import { AppShell } from './components/AppShell/AppShell';
import { Login } from './components/Login';
import { Dashboard } from './pages/Dashboard';
import api from './api/api';
import { getCurrentUser } from './api/authApi';
import {
  fallbackDashboardData,
  getDashboardSummary,
  getProjectDashboard,
  getProjects,
  type DashboardData,
} from './api/dashboardApi';
import "./App.css";

const mergeUserIntoDashboard = (data: DashboardData, user: Awaited<ReturnType<typeof getCurrentUser>>): DashboardData => {
  const displayName = user.first_name || user.username;
  const initialsSource = `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.username;
  const initials = initialsSource
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return {
    ...data,
    user: {
      ...data.user,
      id: user.id,
      username: user.username,
      firstName: user.first_name,
      lastName: user.last_name,
      email: user.email,
      displayName,
      initials: initials || user.username.slice(0, 2).toUpperCase(),
    },
  };
};

const App: React.FC = () => {
  const [token, setToken] = useState<string | null>(localStorage.getItem('authToken'));
  const [dashboardData, setDashboardData] = useState<DashboardData>(fallbackDashboardData);
  const [activePage, setActivePage] = useState(fallbackDashboardData.navigation.activePage);
  const [searchValue, setSearchValue] = useState('');
  const [isDashboardLoading, setIsDashboardLoading] = useState(false);
  const [dashboardError, setDashboardError] = useState<string | null>(null);

  useEffect(() => {
    if (token) {
      api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      localStorage.setItem('authToken', token);
    } else {
      delete api.defaults.headers.common['Authorization'];
      localStorage.removeItem('authToken');
    }
  }, [token]);

  const loadDashboardData = useCallback(async () => {
    if (!token) return;

    setIsDashboardLoading(true);
    setDashboardError(null);

    try {
      const [user, projects, summary] = await Promise.all([
        getCurrentUser(),
        getProjects(),
        getDashboardSummary(),
      ]);

      const selectedProjectSlug = projects[0]?.slug || summary.project.slug;
      const projectDashboard = selectedProjectSlug === summary.project.slug
        ? summary
        : await getProjectDashboard(selectedProjectSlug);
      const nextData = mergeUserIntoDashboard(projectDashboard, user);

      setDashboardData(nextData);
      setActivePage(nextData.navigation.activePage || 'Dashboard');
    } catch {
      setDashboardData(fallbackDashboardData);
      setActivePage(fallbackDashboardData.navigation.activePage);
      setDashboardError('Unable to load live dashboard data. Showing development fallback data.');
    } finally {
      setIsDashboardLoading(false);
    }
  }, [token]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadDashboardData();
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [loadDashboardData]);

  const handleLogin = (newToken: string) => setToken(newToken);

  const handleLogout = () => {
    setToken(null);
    setDashboardData(fallbackDashboardData);
    setDashboardError(null);
    setActivePage(fallbackDashboardData.navigation.activePage);
  };

  if (!token) {
    return <Login onLogin={handleLogin} />;
  }

  return (
    <AppShell
      activePage={activePage}
      projectName={dashboardData.project.name}
      userName={dashboardData.user.displayName || dashboardData.user.username}
      userRole={dashboardData.user.role}
      userInitials={dashboardData.user.initials}
      notificationCount={dashboardData.navigation.notificationCount}
      searchValue={searchValue}
      sprint={dashboardData.sprint}
      onSearchChange={setSearchValue}
      onNavigate={setActivePage}
    >
      <Dashboard
        data={dashboardData}
        isLoading={isDashboardLoading}
        error={dashboardError}
        onRetry={loadDashboardData}
        onLogout={handleLogout}
      />
    </AppShell>
  );
}

export default App;
