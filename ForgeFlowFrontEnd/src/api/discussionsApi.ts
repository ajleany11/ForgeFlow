import api from './api';

export type DiscussionTargetType =
  | 'project'
  | 'task'
  | 'model'
  | 'page'
  | 'workflow'
  | 'endpoint';

export type DiscussionStatus = 'open' | 'resolved';

export type DiscussionThread = {
  id: number;
  project: number;
  title: string;
  target_type: DiscussionTargetType;
  target_object_id: string | null;
  target_label: string;
  status: DiscussionStatus;
  created_by: number | null;
  created_by_username: string | null;
  created_by_full_name: string | null;
  comment_count: number;
  latest_comment_body: string;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
};

export type DiscussionComment = {
  id: number;
  thread: number;
  author: number | null;
  author_username: string | null;
  author_full_name: string | null;
  body: string;
  created_at: string;
  updated_at: string;
};

export type CreateDiscussionPayload = {
  title: string;
  target_type: DiscussionTargetType;
  target_object_id?: string | null;
  target_label?: string;
  body: string;
};

const discussionsPath = (projectId: number) => `/projects/${projectId}/discussions/`;
const discussionPath = (projectId: number, threadId: number) =>
  `${discussionsPath(projectId)}${threadId}/`;

export async function getDiscussions(projectId: number): Promise<DiscussionThread[]> {
  const response = await api.get<DiscussionThread[]>(discussionsPath(projectId));
  return response.data;
}

export async function getDiscussion(
  projectId: number,
  threadId: number,
): Promise<DiscussionThread> {
  const response = await api.get<DiscussionThread>(discussionPath(projectId, threadId));
  return response.data;
}

export async function createDiscussion(
  projectId: number,
  payload: CreateDiscussionPayload,
): Promise<DiscussionThread> {
  const response = await api.post<DiscussionThread>(discussionsPath(projectId), payload);
  return response.data;
}

export async function getDiscussionComments(
  projectId: number,
  threadId: number,
): Promise<DiscussionComment[]> {
  const response = await api.get<DiscussionComment[]>(
    `${discussionPath(projectId, threadId)}comments/`,
  );
  return response.data;
}

export async function addDiscussionComment(
  projectId: number,
  threadId: number,
  body: string,
): Promise<DiscussionComment> {
  const response = await api.post<DiscussionComment>(
    `${discussionPath(projectId, threadId)}comments/`,
    { body },
  );
  return response.data;
}

export async function updateDiscussionStatus(
  projectId: number,
  threadId: number,
  status: DiscussionStatus,
): Promise<DiscussionThread> {
  const response = await api.patch<DiscussionThread>(discussionPath(projectId, threadId), {
    status,
  });
  return response.data;
}
