import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  fetchProjectActivity,
  type ActivityFilters,
  type ActivityItem,
  type PaginatedActivityResponse,
} from '../api/activityApi';
import type { ProjectSummary, TeamMember } from '../api/dashboardApi';

type ActivityPageProps = {
  project: ProjectSummary | null;
  teamMembers: TeamMember[];
  onNavigate: (page: string) => void;
};

type DateGroup = 'Today' | 'Yesterday' | 'This week' | 'Older';

const EMPTY_RESPONSE: PaginatedActivityResponse = {
  count: 0,
  next: null,
  previous: null,
  results: [],
};

const ACTIONS = [
  'created', 'updated', 'deleted', 'moved', 'commented', 'assigned', 'completed',
  'generated', 'exported', 'permission_changed', 'member_added', 'member_removed',
];

const OBJECT_TYPES = [
  'project', 'settings', 'member', 'permission', 'task', 'sprint', 'milestone',
  'discussion', 'comment', 'model', 'endpoint', 'page', 'workflow', 'generator',
];

const TARGET_PAGES: Record<string, string> = {
  project: 'Project Settings',
  settings: 'Project Settings',
  member: 'Team',
  permission: 'Team',
  task: 'Tasks',
  sprint: 'Sprints',
  milestone: 'Milestones',
  discussion: 'Discussions',
  comment: 'Discussions',
  model: 'Models & Routing',
  field: 'Models & Routing',
  relationship: 'Models & Routing',
  route: 'Models & Routing',
  endpoint: 'API Designer',
  page: 'UI Builder',
  component: 'UI Builder',
  binding: 'UI Builder',
  workflow: 'Workflows',
  generator: 'Code Generation',
};

const labelForValue = (value: string) => value
  .split('_')
  .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
  .join(' ');

const startOfDay = (value: Date) => new Date(value.getFullYear(), value.getMonth(), value.getDate());

const groupForDate = (createdAt: string, now = new Date()): DateGroup => {
  const date = startOfDay(new Date(createdAt));
  const today = startOfDay(now);
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const weekStart = new Date(today);
  const weekday = today.getDay() || 7;
  weekStart.setDate(today.getDate() - weekday + 1);

  if (date.getTime() === today.getTime()) return 'Today';
  if (date.getTime() === yesterday.getTime()) return 'Yesterday';
  if (date >= weekStart) return 'This week';
  return 'Older';
};

const formatTimestamp = (createdAt: string, now = new Date()) => {
  const date = new Date(createdAt);
  const elapsedSeconds = Math.max(0, Math.round((now.getTime() - date.getTime()) / 1000));
  if (elapsedSeconds < 60) return 'Just now';
  if (elapsedSeconds < 3600) return `${Math.floor(elapsedSeconds / 60)} minutes ago`;
  if (elapsedSeconds < 86400) return `${Math.floor(elapsedSeconds / 3600)} hours ago`;
  if (elapsedSeconds < 172800) {
    return `Yesterday, ${date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
  }
  return date.toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
};

const initialsFor = (name: string) => name
  .split(/\s+/)
  .filter(Boolean)
  .map((part) => part[0])
  .join('')
  .slice(0, 2)
  .toUpperCase() || '??';

const ActivityIcon = ({ action }: { action: string }) => {
  const iconPath = action === 'commented'
    ? <path d="M5 6.5h14v9H10l-4 3v-3H5z" />
    : action === 'generated' || action === 'exported'
      ? <><path d="M12 3v12" /><path d="m8 11 4 4 4-4" /><path d="M5 19h14" /></>
      : action === 'moved'
        ? <><path d="M5 8h11" /><path d="m13 5 3 3-3 3" /><path d="M19 16H8" /><path d="m11 13-3 3 3 3" /></>
        : action.includes('member') || action === 'permission_changed'
          ? <><circle cx="9" cy="8" r="3" /><path d="M3.5 19c.5-4 2.5-6 5.5-6s5 2 5.5 6" /><path d="M17 8v6M14 11h6" /></>
          : <><rect x="5" y="5" width="14" height="14" rx="3" /><path d="m8.5 12 2.2 2.2 4.8-5" /></>;

  return (
    <span className={`ff-activity-icon action-${action}`} aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {iconPath}
      </svg>
    </span>
  );
};

const ChevronIcon = ({ direction }: { direction: 'left' | 'right' | 'down' }) => {
  const path = direction === 'left'
    ? 'm12 4-6 6 6 6'
    : direction === 'right' ? 'm8 4 6 6-6 6' : 'm4 8 6 6 6-6';
  return <svg viewBox="0 0 20 20" aria-hidden="true"><path d={path} /></svg>;
};

const ActivityRow = ({ item, onNavigate }: { item: ActivityItem; onNavigate: (page: string) => void }) => {
  const targetPage = TARGET_PAGES[item.object_type];
  const actorName = item.actor.display_name || item.user_full_name || item.user_name || 'Unknown';
  return (
    <article className="ff-activity-page-row">
      <ActivityIcon action={item.action} />
      <div className="ff-activity-page-summary">
        <strong>{item.summary}</strong>
      </div>
      <div className="ff-activity-page-actor">
        <span className="ff-activity-page-avatar">{initialsFor(actorName)}</span>
        <span>{actorName}</span>
      </div>
      <time dateTime={item.created_at}>{formatTimestamp(item.created_at)}</time>
      <span className={`ff-activity-object type-${item.object_type || 'activity'}`}>
        {labelForValue(item.object_type || 'activity')}
      </span>
      <div className="ff-activity-target">
        {targetPage && item.target_name ? (
          <button type="button" onClick={() => onNavigate(targetPage)}>
            <span>{item.target_name}</span>
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7 4 6 6-6 6" /></svg>
          </button>
        ) : (
          <span>{item.target_name}</span>
        )}
      </div>
    </article>
  );
};

export const ActivityPage = ({ project, teamMembers, onNavigate }: ActivityPageProps) => {
  const projectId = project?.id;
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [action, setAction] = useState('');
  const [objectType, setObjectType] = useState('');
  const [actor, setActor] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [response, setResponse] = useState<PaginatedActivityResponse>(EMPTY_RESPONSE);
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const filters = useMemo<ActivityFilters>(() => ({
    search: debouncedSearch || undefined,
    action: action || undefined,
    object_type: objectType || undefined,
    actor: actor || undefined,
    date_from: dateFrom || undefined,
    date_to: dateTo || undefined,
    ordering: '-created_at',
    page_size: 20,
  }), [action, actor, dateFrom, dateTo, debouncedSearch, objectType]);

  const loadPage = useCallback(async (targetPage: number, append = false) => {
    const requestId = ++requestIdRef.current;
    if (!projectId) {
      setItems([]);
      setResponse(EMPTY_RESPONSE);
      setIsLoading(false);
      return;
    }
    if (append) {
      setIsLoadingMore(true);
    } else {
      setIsLoading(true);
    }
    setError(null);
    try {
      const next = await fetchProjectActivity(projectId, { ...filters, page: targetPage });
      if (requestId !== requestIdRef.current) return;
      setResponse(next);
      setItems((current) => append
        ? [...current, ...next.results.filter((item) => !current.some((existing) => existing.id === item.id))]
        : next.results);
      setPage(targetPage);
    } catch {
      if (requestId !== requestIdRef.current) return;
      setError('Unable to load project activity.');
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false);
        setIsLoadingMore(false);
      }
    }
  }, [filters, projectId]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => void loadPage(1), 0);
    return () => window.clearTimeout(timeoutId);
  }, [loadPage]);

  const groupedItems = useMemo(() => {
    const groups = new Map<DateGroup, ActivityItem[]>();
    (['Today', 'Yesterday', 'This week', 'Older'] as DateGroup[]).forEach((group) => groups.set(group, []));
    items.forEach((item) => groups.get(groupForDate(item.created_at))?.push(item));
    return groups;
  }, [items]);

  const hasFilters = Boolean(search || action || objectType || actor || dateFrom || dateTo);
  const totalPages = Math.max(1, Math.ceil(response.count / 20));
  const visiblePages = Array.from({ length: totalPages }, (_, index) => index + 1)
    .filter((number) => number === 1 || number === totalPages || Math.abs(number - page) <= 1);

  const clearFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setAction('');
    setObjectType('');
    setActor('');
    setDateFrom('');
    setDateTo('');
  };

  return (
    <div className="ff-activity-page">
      <header className="ff-activity-page-header">
        <h1>Activity</h1>
        <p>Track project changes, updates, and generated events.</p>
      </header>

      <section className="ff-activity-filters" aria-label="Activity filters">
        <label className="ff-activity-search">
          <span className="sr-only">Search activity</span>
          <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5" /><path d="m13 13 4 4" /></svg>
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search activity" />
        </label>
        <label><span>Object type</span><select aria-label="Object type" value={objectType} onChange={(event) => setObjectType(event.target.value)}><option value="">All types</option>{OBJECT_TYPES.map((value) => <option key={value} value={value}>{labelForValue(value)}</option>)}</select></label>
        <label><span>Action</span><select aria-label="Action" value={action} onChange={(event) => setAction(event.target.value)}><option value="">All actions</option>{ACTIONS.map((value) => <option key={value} value={value}>{labelForValue(value)}</option>)}</select></label>
        <label><span>Actor</span><select aria-label="Actor" value={actor} onChange={(event) => setActor(event.target.value)}><option value="">All actors</option>{teamMembers.filter((member) => member.user_id).map((member) => <option key={member.user_id} value={member.user_id}>{member.full_name || member.username}</option>)}</select></label>
        <label><span>From date</span><input aria-label="From date" type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} /></label>
        <label><span>To date</span><input aria-label="To date" type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} /></label>
        <button className="ff-activity-clear" type="button" onClick={clearFilters} disabled={!hasFilters}>Clear filters</button>
      </section>

      <section className="ff-activity-timeline" aria-live="polite">
        {isLoading ? (
          <div className="ff-activity-page-state">Loading project activity...</div>
        ) : error ? (
          <div className="ff-activity-page-state error"><span>{error}</span><button type="button" onClick={() => void loadPage(page)}>Retry</button></div>
        ) : items.length === 0 ? (
          <div className="ff-activity-page-state">{hasFilters ? 'No activity matches these filters.' : 'No project activity yet.'}</div>
        ) : (
          <>
            {[...groupedItems.entries()].map(([group, groupItems]) => groupItems.length > 0 && (
              <div className="ff-activity-date-group" key={group}>
                <h2>{group}</h2>
                {groupItems.map((item) => <ActivityRow item={item} onNavigate={onNavigate} key={item.id} />)}
              </div>
            ))}
            <footer className="ff-activity-pagination">
              <span>Showing {items.length} of {response.count} activities</span>
              <button className="ff-activity-load-more" type="button" disabled={!response.next || isLoadingMore} onClick={() => void loadPage(page + 1, true)}><span>{isLoadingMore ? 'Loading...' : 'Load more'}</span><ChevronIcon direction="down" /></button>
              <div className="ff-activity-pages" aria-label="Activity pages">
                <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => void loadPage(page - 1)}><ChevronIcon direction="left" /></button>
                {visiblePages.map((number, index) => (
                  <span key={number} className="ff-activity-page-number">
                    {index > 0 && visiblePages[index - 1] !== number - 1 ? <i>…</i> : null}
                    <button type="button" className={number === page ? 'active' : ''} aria-label={`Page ${number}`} onClick={() => void loadPage(number)}>{number}</button>
                  </span>
                ))}
                <button type="button" aria-label="Next page" disabled={page >= totalPages} onClick={() => void loadPage(page + 1)}><ChevronIcon direction="right" /></button>
              </div>
            </footer>
          </>
        )}
      </section>
    </div>
  );
};
