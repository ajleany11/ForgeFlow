import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { AppShell } from './components/AppShell/AppShell';
import { CreateProjectModal } from './components/CreateProjectModal';
import { Login } from './components/Login';
import { ArchitectureDesignerPage } from './pages/ArchitectureDesignerPage';
import { ApiDesignerPage } from './pages/ApiDesignerPage';
import { ActivityPage } from './pages/ActivityPage';
import { CodeGenerationPage } from './pages/CodeGenerationPage';
import { Dashboard } from './pages/Dashboard';
import { DatabaseExplorerPage } from './pages/DatabaseExplorerPage';
import { DeploymentPage } from './pages/DeploymentPage';
import { DiscussionsPage } from './pages/DiscussionsPage';
import { FeatureLandingPage } from './pages/FeatureLandingPage';
import { GitIntegrationPage } from './pages/GitIntegrationPage';
import { KanbanBoardPage } from './pages/KanbanBoardPage';
import { MilestonesPage } from './pages/MilestonesPage';
import { ProjectSettingsPage } from './pages/ProjectSettingsPage';
import { SprintsPage } from './pages/SprintsPage';
import { TimelinePage } from './pages/TimelinePage';
import { UIBuilderPage } from './pages/UIBuilderPage';
import { WorkflowDesignerPage } from './pages/WorkflowDesignerPage';
import api from './api/api';
import { getCurrentUser, refreshAccessToken } from './api/authApi';
import {
  createProject,
  fallbackDashboardData,
  getDashboardSummary,
  getMyInvitations,
  getProjectDashboard,
  getProjects,
  markNotificationsSeen,
  respondToInvitation,
  type CreateProjectPayload,
  type DashboardData,
  type ProjectInvitation,
  type ProjectMemberRole,
  type ProjectSummary,
} from './api/dashboardApi';
import { isProjectSettingsLocation, updateProjectSettingsUrl } from './pages/projectSettingsNavigation';
import { getFeaturePageData, type FeaturePageData } from './api/featurePagesApi';
import {
  loadRememberedAccounts,
  removeRememberedAccount,
  upsertRememberedAccount,
  type RememberedAccount,
} from './api/accountsStorage';
import "./App.css";

const selectedProjectStorageKey = 'forgeflow:selectedProjectSlug';
const isActivityLocation = () => window.location.hash.toLowerCase() === '#activity';

const featurePages = new Set([
  'Architecture',
  'Models & Routing',
  'Workflows',
  'Team',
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

const fetchDashboardPayload = async (preferredProjectSlug?: string | null) => {
  const [user, projects, summary] = await Promise.all([
    getCurrentUser(),
    getProjects(),
    getDashboardSummary(),
  ]);

  const selectedProject = (
    projects.find((project) => project.slug === preferredProjectSlug)
    || projects.find((project) => project.slug === summary.project.slug)
    || projects[0]
    || null
  );
  const selectedProjectSlug = selectedProject?.slug || summary.project.slug;
  const projectDashboard = selectedProjectSlug === summary.project.slug
    ? summary
    : await getProjectDashboard(selectedProjectSlug);

  return {
    dashboard: mergeUserIntoDashboard(projectDashboard, user),
    project: selectedProject,
    projects,
  };
};

const App: React.FC = () => {
  const [token, setToken] = useState<string | null>(localStorage.getItem('authToken'));
  const [refreshToken, setRefreshToken] = useState<string | null>(localStorage.getItem('refreshToken'));
  const [dashboardData, setDashboardData] = useState<DashboardData>(fallbackDashboardData);
  const [currentProject, setCurrentProject] = useState<ProjectSummary | null>(null);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [activePage, setActivePage] = useState(() => (
    isActivityLocation()
      ? 'Activity'
      : isProjectSettingsLocation() ? 'Project Settings' : fallbackDashboardData.navigation.activePage
  ));
  const [searchValue, setSearchValue] = useState('');
  const [isDashboardLoading, setIsDashboardLoading] = useState(false);
  const [isSwitchingProject, setIsSwitchingProject] = useState(false);
  const [isCreateProjectOpen, setIsCreateProjectOpen] = useState(false);
  const [shouldOpenSprintForm, setShouldOpenSprintForm] = useState(false);
  const [rememberedAccounts, setRememberedAccounts] = useState<RememberedAccount[]>(() => loadRememberedAccounts());
  const [isAddingAccount, setIsAddingAccount] = useState(false);
  const [dashboardError, setDashboardError] = useState<string | null>(null);
  const [featurePageData, setFeaturePageData] = useState<FeaturePageData | null>(null);
  const [pendingInvitations, setPendingInvitations] = useState<ProjectInvitation[]>([]);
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
    setCurrentProject(null);
    setProjects([]);
    setDashboardError(null);
    setFeaturePageData(null);
    setFeaturePageError(null);
    setPendingInvitations([]);
    setActivePage(fallbackDashboardData.navigation.activePage);
  }, []);

  const rememberCurrentAccount = useCallback((user: DashboardData['user'], authToken: string, currentRefreshToken: string) => {
    setRememberedAccounts((current) => upsertRememberedAccount(current, {
      username: user.username,
      email: user.email,
      displayName: user.displayName,
      initials: user.initials,
      authToken,
      refreshToken: currentRefreshToken,
    }));
  }, []);

  const loadDashboardData = useCallback(async (options?: { navigate?: boolean }) => {
    if (!token) return;
    const shouldNavigate = options?.navigate ?? false;

    setIsDashboardLoading(true);
    setDashboardError(null);

    try {
      const preferredProjectSlug = localStorage.getItem(selectedProjectStorageKey);
      const { dashboard: nextData, project: nextProject, projects: nextProjects } = await fetchDashboardPayload(preferredProjectSlug);

      setDashboardData(nextData);
      setCurrentProject(nextProject);
      setProjects(nextProjects);
      if (refreshToken) {
        rememberCurrentAccount(nextData.user, token, refreshToken);
      }
      if (nextProject?.slug) {
        localStorage.setItem(selectedProjectStorageKey, nextProject.slug);
      }
      if (shouldNavigate) {
        setActivePage(isProjectSettingsLocation() ? 'Project Settings' : nextData.navigation.activePage || 'Dashboard');
      }
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 401 && refreshToken) {
        try {
          const nextToken = await refreshAccessToken(refreshToken);
          api.defaults.headers.common['Authorization'] = `Bearer ${nextToken}`;
          localStorage.setItem('authToken', nextToken);
          setToken(nextToken);

          const preferredProjectSlug = localStorage.getItem(selectedProjectStorageKey);
          const { dashboard: nextData, project: nextProject, projects: nextProjects } = await fetchDashboardPayload(preferredProjectSlug);

          setDashboardData(nextData);
          setCurrentProject(nextProject);
          setProjects(nextProjects);
          rememberCurrentAccount(nextData.user, nextToken, refreshToken);
          if (nextProject?.slug) {
            localStorage.setItem(selectedProjectStorageKey, nextProject.slug);
          }
          if (shouldNavigate) {
            setActivePage(isProjectSettingsLocation() ? 'Project Settings' : nextData.navigation.activePage || 'Dashboard');
          }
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
      if (shouldNavigate) {
        setActivePage(fallbackDashboardData.navigation.activePage);
      }
      setDashboardError(`Unable to load live dashboard data (${detail}). Showing development fallback data.`);
    } finally {
      setIsDashboardLoading(false);
    }
  }, [refreshToken, resetAuth, rememberCurrentAccount, token]);

  const loadInvitations = useCallback(async () => {
    if (!token) return;
    try {
      const invitations = await getMyInvitations();
      setPendingInvitations(invitations);
    } catch (error) {
      console.error('Unable to load pending invitations:', error);
    }
  }, [token]);

  const handleRespondInvitation = useCallback(async (invitationId: number, responseAction: 'accept' | 'decline') => {
    try {
      await respondToInvitation(invitationId, responseAction);
      setPendingInvitations((current) => current.filter((invitation) => invitation.id !== invitationId));
      if (responseAction === 'accept') {
        await loadDashboardData();
      }
    } catch (error) {
      console.error(`Unable to ${responseAction} invitation:`, error);
    }
  }, [loadDashboardData]);

  const handleMarkNotificationsSeen = useCallback(() => {
    if (!currentProject?.id) return;
    void markNotificationsSeen(currentProject.id).catch((error) => {
      console.error('Unable to mark notifications as seen:', error);
    });
  }, [currentProject]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadDashboardData({ navigate: true });
      void loadInvitations();
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [loadDashboardData, loadInvitations]);

  const loadFeaturePageData = useCallback(async (page: string) => {
    if (!token || page === 'Dashboard' || page === 'Project Settings' || !featurePages.has(page)) return;

    setIsFeaturePageLoading(true);
    setFeaturePageError(null);
    setFeaturePageData(null);

    try {
      const nextData = await getFeaturePageData(page, currentProject);
      setFeaturePageData(nextData);
    } catch {
      setFeaturePageData(null);
      setFeaturePageError(`Unable to load live ${page} data from the backend.`);
    } finally {
      setIsFeaturePageLoading(false);
    }
  }, [currentProject, token]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadFeaturePageData(activePage);
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [activePage, loadFeaturePageData]);

  useEffect(() => {
    const syncPageFromHistory = (event: PopStateEvent) => {
      const page: string | undefined = (event.state as { page?: string } | null)?.page;
      if (page) {
        setActivePage(page);
      } else if (isActivityLocation()) {
        setActivePage('Activity');
      } else if (isProjectSettingsLocation()) {
        setActivePage('Project Settings');
      }
    };
    window.addEventListener('popstate', syncPageFromHistory);
    return () => window.removeEventListener('popstate', syncPageFromHistory);
  }, []);

  useEffect(() => {
    const handleBackspace = (event: KeyboardEvent) => {
      if (event.key !== 'Backspace') return;
      const target = event.target as HTMLElement;
      const isEditable =
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable;
      if (!isEditable) {
        event.preventDefault();
        window.history.back();
      }
    };
    document.addEventListener('keydown', handleBackspace);
    return () => document.removeEventListener('keydown', handleBackspace);
  }, []);

  const handleNavigate = useCallback((page: string) => {
    if (page === 'Project Settings') {
      updateProjectSettingsUrl('general');
    } else {
      const url = new URL(window.location.href);
      if (page === 'Activity') {
        url.hash = 'activity';
      } else {
        url.hash = '';
      }
      if (url.searchParams.has('tab')) {
        url.searchParams.delete('tab');
      }
      window.history.pushState({ page }, '', url);
    }
    setActivePage(page);
  }, []);

  const handleLogin = (newToken: string, newRefreshToken: string) => {
    setToken(newToken);
    setRefreshToken(newRefreshToken);
  };

  const handleLogout = useCallback(() => {
    const activeUsername = dashboardData.user.username;
    if (activeUsername) {
      setRememberedAccounts((current) => removeRememberedAccount(current, activeUsername));
    }
    resetAuth();
  }, [dashboardData.user.username, resetAuth]);

  const beginNewSession = useCallback((newToken: string, newRefreshToken: string) => {
    localStorage.removeItem(selectedProjectStorageKey);
    setDashboardData(fallbackDashboardData);
    setCurrentProject(null);
    setProjects([]);
    setDashboardError(null);
    setFeaturePageData(null);
    setFeaturePageError(null);
    setPendingInvitations([]);
    setActivePage(fallbackDashboardData.navigation.activePage);
    setToken(newToken);
    setRefreshToken(newRefreshToken);
  }, []);

  const handleSwitchAccount = useCallback((account: RememberedAccount) => {
    if (account.username === dashboardData.user.username) return;
    beginNewSession(account.authToken, account.refreshToken);
  }, [beginNewSession, dashboardData.user.username]);

  const handleAddAccount = useCallback(() => setIsAddingAccount(true), []);

  const handleAddAccountLogin = useCallback((newToken: string, newRefreshToken: string) => {
    setIsAddingAccount(false);
    beginNewSession(newToken, newRefreshToken);
  }, [beginNewSession]);

  const cancelAddAccount = useCallback(() => setIsAddingAccount(false), []);

  const openCreateProjectModal = useCallback(() => setIsCreateProjectOpen(true), []);
  const closeCreateProjectModal = useCallback(() => setIsCreateProjectOpen(false), []);

  const handleAddSprint = useCallback(() => {
    setShouldOpenSprintForm(true);
    setActivePage('Sprints');
  }, []);

  const handleSprintFormAutoOpenHandled = useCallback(() => setShouldOpenSprintForm(false), []);

  const handleCreateProject = useCallback(async (payload: CreateProjectPayload) => {
    const createdProject = await createProject(payload);
    const [user, nextDashboard, nextProjects] = await Promise.all([
      getCurrentUser(),
      getProjectDashboard(createdProject.slug),
      getProjects(),
    ]);
    const selectedProject = nextProjects.find((project) => project.slug === createdProject.slug) || createdProject;

    localStorage.setItem(selectedProjectStorageKey, createdProject.slug);
    setProjects(nextProjects);
    setCurrentProject(selectedProject);
    setDashboardData(mergeUserIntoDashboard(nextDashboard, user));
    setDashboardError(null);
    setFeaturePageData(null);
    setFeaturePageError(null);
    setActivePage('Dashboard');
  }, []);

  const handleSwitchProject = useCallback(async (projectSlug: string) => {
    if (!projectSlug || projectSlug === currentProject?.slug) return;

    setIsSwitchingProject(true);
    setIsDashboardLoading(true);
    setDashboardError(null);
    setFeaturePageData(null);
    setFeaturePageError(null);

    try {
      const [user, nextDashboard] = await Promise.all([
        getCurrentUser(),
        getProjectDashboard(projectSlug),
      ]);
      const selectedProject = projects.find((project) => project.slug === projectSlug) || null;

      localStorage.setItem(selectedProjectStorageKey, projectSlug);
      setCurrentProject(selectedProject);
      setDashboardData(mergeUserIntoDashboard(nextDashboard, user));
      setActivePage('Dashboard');
    } catch (switchError) {
      const detail = axios.isAxiosError(switchError)
        ? `${switchError.response?.status ?? 'Network'} ${switchError.config?.method?.toUpperCase() ?? 'GET'} ${switchError.config?.url ?? 'request'}`
        : 'Unexpected project switch error';

      console.error('Unable to switch project:', switchError);
      setDashboardError(`Unable to switch projects (${detail}).`);
      throw switchError;
    } finally {
      setIsSwitchingProject(false);
      setIsDashboardLoading(false);
    }
  }, [currentProject?.slug, projects]);

  const handleProjectDeleted = useCallback(async () => {
    const deletedSlug = currentProject?.slug;
    const remaining = projects.filter((p) => p.slug !== deletedSlug);
    if (remaining.length > 0) {
      localStorage.setItem(selectedProjectStorageKey, remaining[0].slug);
      await loadDashboardData();
    } else {
      localStorage.removeItem(selectedProjectStorageKey);
      setCurrentProject(null);
      setProjects([]);
      setDashboardData(fallbackDashboardData);
      setActivePage('Dashboard');
      openCreateProjectModal();
    }
  }, [currentProject?.slug, projects, loadDashboardData, openCreateProjectModal]);

  if (!token) {
    return <Login onLogin={handleLogin} />;
  }

  if (isAddingAccount) {
    return <Login onLogin={handleAddAccountLogin} onCancel={cancelAddAccount} />;
  }

  // Reviewers can view everything in the active project but can't create,
  // edit, or delete anything — pages that allow editing must check this.
  const isReviewer = dashboardData.teamMembers.some(
    (member) => member.user_id === dashboardData.user.id && member.role === 'reviewer'
  );
  const currentProjectRole = dashboardData.teamMembers.find(
    (member) => member.user_id === dashboardData.user.id
  )?.role as ProjectMemberRole | undefined;

  return (
    <>
    <AppShell
      activePage={activePage}
      projectName={dashboardData.project.name}
      projects={projects}
      currentProjectSlug={currentProject?.slug || dashboardData.project.slug}
      currentProjectId={currentProject?.id ?? null}
      isSwitchingProject={isSwitchingProject}
      onSwitchProject={handleSwitchProject}
      onOpenCreateProject={openCreateProjectModal}
      userName={dashboardData.user.displayName || dashboardData.user.username}
      userRole={dashboardData.user.role}
      userInitials={dashboardData.user.initials}
      accounts={rememberedAccounts}
      currentUsername={dashboardData.user.username}
      onSwitchAccount={handleSwitchAccount}
      onAddAccount={handleAddAccount}
      onLogout={handleLogout}
      notificationCount={dashboardData.navigation.notificationCount}
      notifications={dashboardData.activities}
      pendingInvitations={pendingInvitations}
      onRespondInvitation={handleRespondInvitation}
      onMarkNotificationsSeen={handleMarkNotificationsSeen}
      searchValue={searchValue}
      sprint={dashboardData.sprint}
      onSearchChange={setSearchValue}
      onNavigate={handleNavigate}
      onAddSprint={handleAddSprint}
    >
      {activePage === 'Dashboard' ? (
        <Dashboard
          data={dashboardData}
          isLoading={isDashboardLoading}
          error={dashboardError}
          onRetry={loadDashboardData}
          onLogout={handleLogout}
          onNavigate={handleNavigate}
          onOpenCreateProject={openCreateProjectModal}
        />
      ) : activePage === 'Activity' ? (
        <ActivityPage
          project={currentProject}
          teamMembers={dashboardData.teamMembers}
          onNavigate={handleNavigate}
        />
      ) : activePage === 'Architecture' ? (
        <ArchitectureDesignerPage project={currentProject} isReviewer={isReviewer} />
      ) : activePage === 'Database Explorer' ? (
        <DatabaseExplorerPage project={currentProject} />
      ) : activePage === 'API Designer' ? (
        <ApiDesignerPage project={currentProject} />
      ) : activePage === 'Code Generation' ? (
        <CodeGenerationPage project={currentProject} isReviewer={isReviewer} />
      ) : activePage === 'Git Integration' ? (
        <GitIntegrationPage project={currentProject} isReviewer={isReviewer} />
      ) : activePage === 'Workflows' ? (
        <WorkflowDesignerPage project={currentProject} isReviewer={isReviewer} />
      ) : activePage === 'Tasks' ? (
        <KanbanBoardPage project={currentProject} isReviewer={isReviewer} />
      ) : activePage === 'Sprints' ? (
        <SprintsPage
          project={currentProject}
          isReviewer={isReviewer}
          autoOpenCreate={shouldOpenSprintForm}
          onAutoOpenCreateHandled={handleSprintFormAutoOpenHandled}
        />
      ) : activePage === 'UI Builder' ? (
        <UIBuilderPage project={currentProject} isReviewer={isReviewer} />
      ) : activePage === 'Milestones' ? (
        <MilestonesPage project={currentProject} isReviewer={isReviewer} isActive={activePage === 'Milestones'} />
      ) : activePage === 'Timeline' ? (
        <TimelinePage project={currentProject} isReviewer={isReviewer} isActive={activePage === 'Timeline'} />
      ) : activePage === 'Deployments' ? (
        <DeploymentPage project={currentProject} onNavigate={handleNavigate} />
      ) : activePage === 'Discussions' ? (
        <DiscussionsPage project={currentProject} isReviewer={isReviewer} />
      ) : activePage === 'Project Settings' ? (
        <ProjectSettingsPage
          project={currentProject}
          currentUserId={dashboardData.user.id}
          currentUserRole={currentProjectRole}
          isReviewer={isReviewer}
          onProjectSaved={loadDashboardData}
          onProjectDeleted={handleProjectDeleted}
        />
      ) : featurePages.has(activePage) ? (
        <FeatureLandingPage
          page={activePage}
          data={featurePageData}
          dashboardData={dashboardData}
          project={currentProject}
          isLoading={isFeaturePageLoading}
          error={featurePageError}
          onRetry={() => loadFeaturePageData(activePage)}
          onMembersChanged={loadDashboardData}
          isReviewer={isReviewer}
        />
      ) : (
        <FeatureLandingPage
          page={activePage}
          data={featurePageData}
          dashboardData={dashboardData}
          project={currentProject}
          isLoading={false}
          error={null}
          onRetry={() => loadFeaturePageData(activePage)}
        />
      )}
    </AppShell>
    <CreateProjectModal
      isOpen={isCreateProjectOpen}
      onClose={closeCreateProjectModal}
      onCreateProject={handleCreateProject}
    />
    </>
  );
}

export default App;
