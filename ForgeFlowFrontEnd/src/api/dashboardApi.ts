import api from "./api";

export type UserSummary = {
  id: number;
  username: string;
  firstName?: string;
  lastName?: string;
  email: string;
  role: string;
  displayName: string;
  initials: string;
};

export type ProjectSummary = {
  id?: number;
  name: string;
  slug: string;
  description?: string;
  created_by_username?: string;
  settings?: Record<string, unknown>;
  created_at?: string;
  updated_at?: string;
  progress?: number;
  estimatedCompletion?: string;
  weeklyProgressChange?: number;
};

export type CreateProjectPayload = {
  name: string;
  slug: string;
  description?: string;
  settings?: Record<string, unknown>;
};

export type Activity = {
  avatar: string;
  color: string;
  name: string;
  action: string;
  time: string;
  tag: string;
  tagTone: string;
};

export type Milestone = {
  title: string;
  date: string;
  percent: number;
  tone: string;
  task_count: number;
  done_count: number;
};

export type KanbanCard = {
  title: string;
  priority: string;
  owner: string;
  tone: string;
};

export type KanbanColumn = {
  title: string;
  count: number;
  tone: string;
  cards: KanbanCard[];
};

export type GraphChange = {
  title: string;
  author: string;
  time: string;
  tone: string;
};

export type TimelineRow = {
  label: string;
  start_date: string;
  end_date: string;
  color: string;
};

export type TimelineSprint = {
  label: string;
  start_date: string;
  end_date: string;
  progress: number;
};

export type TimelineMilestone = {
  label: string;
  date: string;
  color: string;
  completed: boolean;
};

export type TeamMember = {
  id?: number;
  user_id?: number;
  username?: string;
  email?: string;
  full_name?: string;
  initials: string;
  color: string;
  role?: string;
  joined_at?: string;
};

export type SprintSummary = {
  name: string;
  dateRange: string;
  progress: number;
};

export type DashboardData = {
  project: ProjectSummary & {
    progress: number;
    estimatedCompletion: string;
    weeklyProgressChange:number;
  };
  user: UserSummary;
  stats: {
    openTasks: number;
    totalTasks: number;
    highTasks: number;
    mediumTasks: number;
    lowTasks: number;
    completedMilestones: number;
    totalMilestones: number;
    activeTeamMembers: number;
    totalModels: number;
    totalPages: number;
    hasArchitecture: boolean;
    buildStatus: "Passed" | "Failed" | "Running";
    buildDetail: string;
    lastBuildLabel: string;
  };
  activities: Activity[];
  milestones: Milestone[];
  kanbanColumns: KanbanColumn[];
  graphChanges: GraphChange[];
  timelineRows: TimelineRow[];
  timelineSprints: TimelineSprint[];
  timelineMilestones: TimelineMilestone[];
  teamMembers: TeamMember[];
  sprint: SprintSummary;
  navigation: {
    activePage: string;
    notificationCount: number;
  };
};

export const fallbackDashboardData: DashboardData = {
  project: {
    name: "Asset Management System",
    slug: "asset-management-system",
    progress: 62,
    estimatedCompletion: "Aug 28, 2024",
    weeklyProgressChange: 8,
  },
  user: {
    id: 0,
    username: "jeremy",
    firstName: "Jeremy",
    lastName: "",
    email: "jeremy@example.com",
    role: "Project Owner",
    displayName: "Jeremy",
    initials: "JG",
  },
  stats: {
    openTasks: 24,
    totalTasks: 68,
    highTasks: 8,
    mediumTasks: 10,
    lowTasks: 6,
    completedMilestones: 3,
    totalMilestones: 7,
    activeTeamMembers: 6,
    totalModels: 0,
    totalPages: 0,
    hasArchitecture: false,
    buildStatus: "Passed",
    buildDetail: "",
    lastBuildLabel: "2 hours ago",
  },
  activities: [
    { avatar: "SH", color: "#f5b8a9", name: "Sarah", action: "updated the Order model", time: "2 minutes ago", tag: "Models", tagTone: "purple" },
    { avatar: "MK", color: "#d9b195", name: "Mark", action: "created Dashboard page", time: "25 minutes ago", tag: "UI Builder", tagTone: "green" },
    { avatar: "JG", color: "#f2a78a", name: "Jeremy", action: "connected Order -> Payment", time: "45 minutes ago", tag: "Models", tagTone: "purple" },
    { avatar: "LR", color: "#c99b79", name: "Lisa", action: "completed task: Setup CI Pipeline", time: "1 hour ago", tag: "Tasks", tagTone: "blue" },
    { avatar: "CI", color: "#6d55d8", name: "Build #1024", action: "completed successfully", time: "2 hours ago", tag: "Build", tagTone: "green" },
  ],
  milestones: [
    { title: "API Integration", date: "Jul 20, 2024", percent: 60, tone: "#6a45d8", task_count: 0, done_count: 0 },
    { title: "User Management", date: "Jul 28, 2024", percent: 30, tone: "#6a45d8", task_count: 0, done_count: 0 },
    { title: "Frontend Complete", date: "Aug 12, 2024", percent: 15, tone: "#527fdc", task_count: 0, done_count: 0 },
    { title: "Testing Complete", date: "Aug 20, 2024", percent: 0, tone: "#8c5cf6", task_count: 0, done_count: 0 },
    { title: "Deployment", date: "Aug 28, 2024", percent: 0, tone: "#4cbf7c", task_count: 0, done_count: 0 },
  ],
  kanbanColumns: [
    {
      title: "To Do",
      count: 24,
      tone: "neutral",
      cards: [
        { title: "Implement export functionality", priority: "Medium", owner: "Lisa", tone: "yellow" },
        { title: "Add data validation for forms", priority: "Low", owner: "Mark", tone: "green" },
      ],
    },
    {
      title: "In Progress",
      count: 18,
      tone: "blue",
      cards: [
        { title: "Build Order API endpoints", priority: "High", owner: "Jeremy", tone: "red" },
        { title: "Create Dashboard UI", priority: "Medium", owner: "Sarah", tone: "yellow" },
      ],
    },
    {
      title: "In Review",
      count: 14,
      tone: "yellow",
      cards: [
        { title: "User authentication flow", priority: "High", owner: "Mark", tone: "red" },
        { title: "Payment integration", priority: "Medium", owner: "Lisa", tone: "yellow" },
      ],
    },
    {
      title: "Done",
      count: 12,
      tone: "green",
      cards: [
        { title: "Setup project repository", priority: "Low", owner: "Jeremy", tone: "green" },
        { title: "Configure database connection", priority: "Low", owner: "Sarah", tone: "green" },
      ],
    },
  ],
  graphChanges: [
    { title: "Order model updated", author: "Sarah", time: "2 minutes ago", tone: "#6a45d8" },
    { title: "Payment entity added", author: "Jeremy", time: "1 hour ago", tone: "#2cad5f" },
    { title: "User -> Role relationship added", author: "Mark", time: "3 hours ago", tone: "#6a45d8" },
    { title: "Order -> Payment connection added", author: "Lisa", time: "5 hours ago", tone: "#2cad5f" },
  ],
  timelineRows: [
    { label: "Requirements", start_date: "2024-06-01", end_date: "2024-06-21", color: "#55b95e" },
    { label: "Backend Development", start_date: "2024-06-15", end_date: "2024-07-20", color: "#6d4bd6" },
    { label: "Frontend Development", start_date: "2024-07-01", end_date: "2024-08-10", color: "#f6b73d" },
    { label: "Testing", start_date: "2024-07-28", end_date: "2024-08-18", color: "#24b8bf" },
    { label: "Deployment", start_date: "2024-08-19", end_date: "2024-08-28", color: "#aeb5c5" },
  ],
  timelineSprints: [
    { label: "Sprint 1", start_date: "2024-06-01", end_date: "2024-06-14", progress: 100 },
    { label: "Sprint 2", start_date: "2024-06-15", end_date: "2024-06-28", progress: 100 },
    { label: "Sprint 3", start_date: "2024-07-01", end_date: "2024-07-14", progress: 78 },
  ],
  timelineMilestones: [
    { label: "API Integration", date: "2024-07-20", color: "#6a45d8", completed: false },
    { label: "Frontend Complete", date: "2024-08-12", color: "#527fdc", completed: false },
    { label: "Deployment", date: "2024-08-28", color: "#4cbf7c", completed: false },
  ],
  teamMembers: [
    { initials: "SH", color: "#f5b8a9" },
    { initials: "MK", color: "#d9b195" },
    { initials: "JG", color: "#f2a78a" },
    { initials: "LR", color: "#c99b79" },
  ],
  sprint: {
    name: "Sprint 2",
    dateRange: "Jul 1 - Jul 14, 2024",
    progress: 78,
  },
  navigation: {
    activePage: "Dashboard",
    notificationCount: 3,
  },
};

export async function getProjects() {
  const response = await api.get<ProjectSummary[]>("/projects/");
  return response.data;
}

export async function createProject(payload: CreateProjectPayload) {
  const response = await api.post<ProjectSummary>("/projects/", payload);
  return response.data;
}

export type ProjectMemberRole = "owner" | "developer" | "reviewer";

export type MemberRoleUpdateResponse = {
  message: string;
  member: TeamMember;
};

export async function updateProjectMemberRole(projectId: number, memberId: number, role: ProjectMemberRole) {
  const response = await api.patch<MemberRoleUpdateResponse>(
    `/projects/${projectId}/members/${memberId}/`,
    { role }
  );
  return response.data;
}

export async function removeProjectMember(projectId: number, memberId: number) {
  await api.delete(`/projects/${projectId}/members/${memberId}/`);
}

export async function getProjectMembers(projectId: number): Promise<TeamMember[]> {
  const response = await api.get<TeamMember[]>(`/projects/${projectId}/members/`);
  return response.data;
}

export type InvitationStatus = "pending" | "accepted" | "declined";

export type ProjectInvitation = {
  id: number;
  project: number;
  project_name: string;
  invited_user: number;
  invited_username: string;
  invited_email: string;
  invited_by: number | null;
  invited_by_username: string | null;
  role: ProjectMemberRole;
  role_display: string;
  status: InvitationStatus;
  status_display: string;
  created_at: string;
  responded_at: string | null;
};

export type InviteProjectMemberPayload = {
  identifier: string;
  role: ProjectMemberRole;
};

export type InviteProjectMemberResponse = {
  message: string;
  invitation: ProjectInvitation;
};

// Sends a pending invitation — does NOT add the user to the project. They
// must accept it (see respondToInvitation) before becoming a ProjectMember.
export async function inviteProjectMember(projectId: number, payload: InviteProjectMemberPayload) {
  const response = await api.post<InviteProjectMemberResponse>(`/projects/${projectId}/members/`, payload);
  return response.data;
}

export async function getMyInvitations() {
  const response = await api.get<ProjectInvitation[]>("/invitations/");
  return response.data;
}

export async function respondToInvitation(invitationId: number, action: "accept" | "decline") {
  const response = await api.post<{ message: string; invitation: ProjectInvitation }>(
    `/invitations/${invitationId}/respond/`,
    { action }
  );
  return response.data;
}

export async function getDashboardSummary() {
  const response = await api.get<DashboardData>("/projects/metrics/");
  return response.data;
}

export async function getProjectDashboard(projectSlug: string) {
  const response = await api.get<DashboardData>(`/projects/metrics/?project=${encodeURIComponent(projectSlug)}`);
  return response.data;
}

export async function markNotificationsSeen(projectId: number): Promise<void> {
  await api.post(`/projects/${projectId}/notifications/seen/`);
}
