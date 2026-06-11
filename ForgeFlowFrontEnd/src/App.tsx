import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { AppShell } from './components/AppShell/AppShell';
import { Login } from './components/Login';
import { Dashboard } from './pages/Dashboard';
<<<<<<< HEAD
import api from './api/api';
import "./App.css";
=======
import { FeatureLandingPage } from './pages/FeatureLandingPage';
import api from './api/api';
import { getCurrentUser, refreshAccessToken } from './api/authApi';
import {
  fallbackDashboardData,
  getDashboardSummary,
  getProjectDashboard,
  getProjects,
  type DashboardData,
} from './api/dashboardApi';
import { getFeaturePageData, type FeaturePageData } from './api/featurePagesApi';
import "./App.css";

const featurePages = new Set([
  'Architecture',
  'Models & Routing',
  'UI Builder',
  'Workflows',
  'API Designer',
]);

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

const fetchDashboardPayload = async () => {
  const [user, projects, summary] = await Promise.all([
    getCurrentUser(),
    getProjects(),
    getDashboardSummary(),
  ]);

  const selectedProjectSlug = projects[0]?.slug || summary.project.slug;
  const projectDashboard = selectedProjectSlug === summary.project.slug
    ? summary
    : await getProjectDashboard(selectedProjectSlug);

  return mergeUserIntoDashboard(projectDashboard, user);
};

>>>>>>> 77841900dd9200b0836adc573605e2094e5dc7a2
const App: React.FC = () => {
  const [token, setToken] = useState<string | null>(localStorage.getItem('authToken'));
  const [refreshToken, setRefreshToken] = useState<string | null>(localStorage.getItem('refreshToken'));
  const [dashboardData, setDashboardData] = useState<DashboardData>(fallbackDashboardData);
  const [activePage, setActivePage] = useState(fallbackDashboardData.navigation.activePage);
  const [searchValue, setSearchValue] = useState('');
  const [isDashboardLoading, setIsDashboardLoading] = useState(false);
  const [dashboardError, setDashboardError] = useState<string | null>(null);
  const [featurePageData, setFeaturePageData] = useState<FeaturePageData | null>(null);
  const [isFeaturePageLoading, setIsFeaturePageLoading] = useState(false);
  const [featurePageError, setFeaturePageError] = useState<string | null>(null);

  useEffect(() => {
    if (token) {
      api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      localStorage.setItem('authToken', token);
    } else {
      delete api.defaults.headers.common['Authorization'];
      localStorage.removeItem('authToken');
    }
  }, [token]);

  useEffect(() => {
    if (refreshToken) {
      localStorage.setItem('refreshToken', refreshToken);
    } else {
      localStorage.removeItem('refreshToken');
    }
  }, [refreshToken]);

  const resetAuth = useCallback(() => {
    setToken(null);
    setRefreshToken(null);
    setDashboardData(fallbackDashboardData);
    setDashboardError(null);
    setFeaturePageData(null);
    setFeaturePageError(null);
    setActivePage(fallbackDashboardData.navigation.activePage);
  }, []);

  const loadDashboardData = useCallback(async () => {
    if (!token) return;

    setIsDashboardLoading(true);
    setDashboardError(null);

    try {
      const nextData = await fetchDashboardPayload();

      setDashboardData(nextData);
      setActivePage(nextData.navigation.activePage || 'Dashboard');
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 401 && refreshToken) {
        try {
          const nextToken = await refreshAccessToken(refreshToken);
          api.defaults.headers.common['Authorization'] = `Bearer ${nextToken}`;
          localStorage.setItem('authToken', nextToken);
          setToken(nextToken);

          const nextData = await fetchDashboardPayload();

          setDashboardData(nextData);
          setActivePage(nextData.navigation.activePage || 'Dashboard');
          return;
        } catch (refreshError) {
          console.error('Unable to refresh authentication token:', refreshError);
          resetAuth();
          return;
        }
      }

      if (axios.isAxiosError(error) && error.response?.status === 401) {
        resetAuth();
        return;
      }

      const detail = axios.isAxiosError(error)
        ? `${error.response?.status ?? 'Network'} ${error.config?.method?.toUpperCase() ?? 'GET'} ${error.config?.url ?? 'request'}`
        : 'Unexpected dashboard load error';

      console.error('Unable to load live dashboard data:', error);
      setDashboardData(fallbackDashboardData);
      setActivePage(fallbackDashboardData.navigation.activePage);
      setDashboardError(`Unable to load live dashboard data (${detail}). Showing development fallback data.`);
    } finally {
      setIsDashboardLoading(false);
    }
  }, [refreshToken, resetAuth, token]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadDashboardData();
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [loadDashboardData]);

  const loadFeaturePageData = useCallback(async (page: string) => {
    if (!token || page === 'Dashboard' || !featurePages.has(page)) return;

    setIsFeaturePageLoading(true);
    setFeaturePageError(null);
    setFeaturePageData(null);

    try {
      const nextData = await getFeaturePageData(page);
      setFeaturePageData(nextData);
    } catch {
      setFeaturePageData(null);
      setFeaturePageError(`Unable to load live ${page} data from the backend.`);
    } finally {
      setIsFeaturePageLoading(false);
    }
  }, [token]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadFeaturePageData(activePage);
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [activePage, loadFeaturePageData]);

  const handleLogin = (newToken: string, newRefreshToken: string) => {
    setToken(newToken);
    setRefreshToken(newRefreshToken);
  };

  const handleLogout = resetAuth;

  if (!token) {
    return <Login onLogin={handleLogin} />;
  }

  return (
<<<<<<< HEAD
    <AppShell>
      <Dashboard onLogout={handleLogout} />
=======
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
      {activePage === 'Dashboard' ? (
        <Dashboard
          data={dashboardData}
          isLoading={isDashboardLoading}
          error={dashboardError}
          onRetry={loadDashboardData}
          onLogout={handleLogout}
        />
      ) : featurePages.has(activePage) ? (
        <FeatureLandingPage
          page={activePage}
          data={featurePageData}
          dashboardData={dashboardData}
          isLoading={isFeaturePageLoading}
          error={featurePageError}
          onRetry={() => loadFeaturePageData(activePage)}
        />
      ) : (
        <FeatureLandingPage
          page={activePage}
          data={featurePageData}
          dashboardData={dashboardData}
          isLoading={false}
          error={null}
          onRetry={() => loadFeaturePageData(activePage)}
        />
      )}
>>>>>>> 77841900dd9200b0836adc573605e2094e5dc7a2
    </AppShell>
  );
}

export default App;
