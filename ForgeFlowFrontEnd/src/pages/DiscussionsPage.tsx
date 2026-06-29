import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from 'react';
import type { ProjectSummary } from '../api/dashboardApi';
import {
  addDiscussionComment,
  createDiscussion,
  getDiscussionComments,
  getDiscussions,
  updateDiscussionStatus,
  type CreateDiscussionPayload,
  type DiscussionComment,
  type DiscussionStatus,
  type DiscussionTargetType,
  type DiscussionThread,
} from '../api/discussionsApi';
import { NewDiscussionModal } from '../components/discussions/NewDiscussionModal';

type DiscussionsPageProps = {
  project: ProjectSummary | null;
  isReviewer?: boolean;
};

const targetLabels: Record<DiscussionTargetType, string> = {
  project: 'Project',
  task: 'Task',
  model: 'Model',
  page: 'Page',
  workflow: 'Workflow',
  endpoint: 'Endpoint',
};

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

function formatDate(value: string): string {
  return dateFormatter.format(new Date(value));
}

function getAuthorName(comment: DiscussionComment): string {
  return comment.author_full_name || comment.author_username || 'Deleted user';
}

export function DiscussionsPage({ project, isReviewer = false }: DiscussionsPageProps) {
  const projectId = project?.id;
  const [threads, setThreads] = useState<DiscussionThread[]>([]);
  const [selectedThreadId, setSelectedThreadId] = useState<number | null>(null);
  const [comments, setComments] = useState<DiscussionComment[]>([]);
  const [commentsThreadId, setCommentsThreadId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [targetFilter, setTargetFilter] = useState<'all' | DiscussionTargetType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | DiscussionStatus>('open');
  const [isLoading, setIsLoading] = useState(false);
  const [isCommentsLoading, setIsCommentsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [commentDraft, setCommentDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const filteredThreads = useMemo(() => {
    const query = deferredSearch.trim().toLocaleLowerCase();
    return threads.filter((thread) => {
      const matchesTarget = targetFilter === 'all' || thread.target_type === targetFilter;
      const matchesStatus = statusFilter === 'all' || thread.status === statusFilter;
      const searchableText = [
        thread.title,
        thread.target_label,
        thread.target_object_id || '',
        thread.latest_comment_body,
      ].join(' ').toLocaleLowerCase();
      return matchesTarget && matchesStatus && (!query || searchableText.includes(query));
    });
  }, [deferredSearch, statusFilter, targetFilter, threads]);

  const selectedThread = useMemo(
    () => filteredThreads.find((thread) => thread.id === selectedThreadId)
      || filteredThreads[0]
      || null,
    [filteredThreads, selectedThreadId],
  );

  const loadThreads = useCallback(async (preferredThreadId?: number) => {
    if (!projectId) {
      setThreads([]);
      setSelectedThreadId(null);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const nextThreads = await getDiscussions(projectId);
      setThreads(nextThreads);
      setSelectedThreadId((currentId) => {
        if (preferredThreadId && nextThreads.some((thread) => thread.id === preferredThreadId)) {
          return preferredThreadId;
        }
        if (currentId && nextThreads.some((thread) => thread.id === currentId)) return currentId;
        return nextThreads[0]?.id || null;
      });
    } catch {
      setError('Unable to load project discussions from the backend.');
    } finally {
      setIsLoading(false);
    }
  }, [projectId]);

  const loadComments = useCallback(async (threadId: number) => {
    if (!projectId) return;
    setIsCommentsLoading(true);
    setDetailError(null);
    try {
      const nextComments = await getDiscussionComments(projectId, threadId);
      setComments(nextComments);
      setCommentsThreadId(threadId);
    } catch {
      setDetailError('Unable to load comments for this discussion.');
    } finally {
      setIsCommentsLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadThreads();
    }, 0);
    return () => window.clearTimeout(timeoutId);
  }, [loadThreads]);

  useEffect(() => {
    if (!selectedThread?.id) return undefined;
    const threadId = selectedThread.id;
    const timeoutId = window.setTimeout(() => {
      void loadComments(threadId);
    }, 0);
    return () => window.clearTimeout(timeoutId);
  }, [loadComments, selectedThread?.id]);

  const showNotice = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(null), 3000);
  };

  const handleCreateDiscussion = async (payload: CreateDiscussionPayload) => {
    if (!projectId) return;
    setIsSubmitting(true);
    try {
      const created = await createDiscussion(projectId, payload);
      setIsModalOpen(false);
      setSelectedThreadId(created.id);
      await Promise.all([loadThreads(created.id), loadComments(created.id)]);
      showNotice('Discussion created.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddComment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!projectId || !selectedThread) return;
    const body = commentDraft.trim();
    if (!body) {
      setDetailError('Enter a comment before submitting.');
      return;
    }

    setIsSubmitting(true);
    setDetailError(null);
    try {
      await addDiscussionComment(projectId, selectedThread.id, body);
      setCommentDraft('');
      await Promise.all([loadThreads(selectedThread.id), loadComments(selectedThread.id)]);
    } catch {
      setDetailError('Unable to add your comment. Your draft has been preserved.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStatusChange = async () => {
    if (!projectId || !selectedThread || isReviewer) return;
    const nextStatus: DiscussionStatus = selectedThread.status === 'open' ? 'resolved' : 'open';
    setIsSubmitting(true);
    setDetailError(null);
    try {
      await updateDiscussionStatus(projectId, selectedThread.id, nextStatus);
      await loadThreads(selectedThread.id);
      showNotice(nextStatus === 'resolved' ? 'Discussion resolved.' : 'Discussion reopened.');
    } catch {
      setDetailError(`Unable to ${nextStatus === 'resolved' ? 'resolve' : 'reopen'} this discussion.`);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!projectId) {
    return (
      <section className="ff-discussions-page">
        <div className="ff-state-banner error">Select a project before opening Discussions.</div>
      </section>
    );
  }

  const visibleComments = commentsThreadId === selectedThread?.id ? comments : [];

  return (
    <section className="ff-discussions-page" aria-labelledby="discussions-title">
      <div className="ff-discussions-header">
        <div>
          <span className="ff-feature-kicker">Collaboration</span>
          <h1 id="discussions-title">Discussions</h1>
          <p>Project conversations tied to tasks, models, pages, workflows, and endpoints.</p>
        </div>
        <button
          className="ff-button ff-button-primary"
          type="button"
          onClick={() => setIsModalOpen(true)}
        >
          New Discussion
        </button>
      </div>

      {(error || notice) ? (
        <div className={`ff-state-banner ${error ? 'error' : ''}`} role={error ? 'alert' : 'status'}>
          <span>{error || notice}</span>
          {error ? <button type="button" onClick={() => void loadThreads()}>Retry</button> : null}
        </div>
      ) : null}

      <div className="ff-discussions-controls" aria-label="Discussion filters">
        <input
          aria-label="Search discussions"
          placeholder="Search discussions"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <select
          aria-label="Filter by target type"
          value={targetFilter}
          onChange={(event) => setTargetFilter(event.target.value as 'all' | DiscussionTargetType)}
        >
          <option value="all">All targets</option>
          {Object.entries(targetLabels).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value as 'all' | DiscussionStatus)}
        >
          <option value="all">All statuses</option>
          <option value="open">Open</option>
          <option value="resolved">Resolved</option>
        </select>
      </div>

      <div className="ff-discussions-layout">
        <div className="ff-discussion-list" aria-label="Discussion threads">
          {isLoading && threads.length === 0 ? (
            <div className="ff-discussion-empty">Loading discussions...</div>
          ) : filteredThreads.length === 0 ? (
            <div className="ff-discussion-empty">
              <strong>No discussions found</strong>
              <span>Adjust the filters or start a new project conversation.</span>
            </div>
          ) : filteredThreads.map((thread) => (
            <button
              className={`ff-discussion-card ${selectedThread?.id === thread.id ? 'selected' : ''}`}
              key={thread.id}
              type="button"
              onClick={() => setSelectedThreadId(thread.id)}
            >
              <div className="ff-discussion-card-topline">
                <span className={`ff-discussion-target target-${thread.target_type}`}>
                  {targetLabels[thread.target_type]}
                </span>
                <span className={`ff-discussion-status ${thread.status}`}>{thread.status}</span>
              </div>
              <strong>{thread.title}</strong>
              <span className="ff-discussion-target-label">
                {thread.target_label || project.name}
              </span>
              <p>{thread.latest_comment_body || 'No comments yet.'}</p>
              <div className="ff-discussion-card-meta">
                <span>{thread.comment_count} {thread.comment_count === 1 ? 'comment' : 'comments'}</span>
                <time dateTime={thread.updated_at}>{formatDate(thread.updated_at)}</time>
              </div>
            </button>
          ))}
        </div>

        <div className="ff-discussion-detail" aria-label="Selected discussion">
          {!selectedThread ? (
            <div className="ff-discussion-empty detail-empty">
              <strong>Select a discussion</strong>
              <span>Choose a thread to read and join the conversation.</span>
            </div>
          ) : (
            <>
              <div className="ff-discussion-detail-header">
                <div>
                  <div className="ff-discussion-card-topline">
                    <span className={`ff-discussion-target target-${selectedThread.target_type}`}>
                      {targetLabels[selectedThread.target_type]}
                    </span>
                    <span className={`ff-discussion-status ${selectedThread.status}`}>
                      {selectedThread.status}
                    </span>
                  </div>
                  <h2>{selectedThread.title}</h2>
                  <span>
                    Started by {selectedThread.created_by_full_name || selectedThread.created_by_username || 'Deleted user'}
                  </span>
                </div>
                {!isReviewer ? (
                  <button
                    className="ff-button ff-button-secondary"
                    disabled={isSubmitting}
                    type="button"
                    onClick={() => void handleStatusChange()}
                  >
                    {selectedThread.status === 'open' ? 'Resolve' : 'Reopen'}
                  </button>
                ) : null}
              </div>

              <div className="ff-discussion-related-card">
                <span>Related {targetLabels[selectedThread.target_type]}</span>
                <strong>{selectedThread.target_label || project.name}</strong>
                {selectedThread.target_object_id ? <small>ID: {selectedThread.target_object_id}</small> : null}
              </div>

              {detailError ? (
                <div className="ff-state-banner error" role="alert">
                  <span>{detailError}</span>
                  {commentsThreadId !== selectedThread.id ? (
                    <button type="button" onClick={() => void loadComments(selectedThread.id)}>Retry</button>
                  ) : null}
                </div>
              ) : null}

              <div className="ff-discussion-comments" aria-label="Comments">
                {isCommentsLoading && commentsThreadId !== selectedThread.id ? (
                  <div className="ff-discussion-empty">Loading comments...</div>
                ) : visibleComments.map((comment) => (
                  <article className="ff-discussion-comment" key={comment.id}>
                    <div>
                      <strong>{getAuthorName(comment)}</strong>
                      <time dateTime={comment.created_at}>{formatDate(comment.created_at)}</time>
                    </div>
                    <p>{comment.body}</p>
                  </article>
                ))}
              </div>

              <form className="ff-discussion-composer" onSubmit={handleAddComment}>
                <label htmlFor="discussion-comment">Add a comment</label>
                <textarea
                  id="discussion-comment"
                  disabled={isSubmitting}
                  placeholder="Write a comment..."
                  rows={4}
                  value={commentDraft}
                  onChange={(event) => setCommentDraft(event.target.value)}
                />
                <div>
                  <button className="ff-button ff-button-primary" disabled={isSubmitting} type="submit">
                    {isSubmitting ? 'Submitting...' : 'Add Comment'}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>

      {isModalOpen ? (
        <NewDiscussionModal
          isSubmitting={isSubmitting}
          onClose={() => setIsModalOpen(false)}
          onSubmit={handleCreateDiscussion}
        />
      ) : null}
    </section>
  );
}

export default DiscussionsPage;
