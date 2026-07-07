import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchProjectActivity, type ActivityItem, type PaginatedActivityResponse } from '../api/activityApi';
import { ActivityPage } from './ActivityPage';

vi.mock('../api/activityApi', () => ({
  fetchProjectActivity: vi.fn(),
}));

const project = { id: 7, name: 'Demo Project', slug: 'demo-project' };
const teamMembers = [{
  id: 1,
  user_id: 12,
  username: 'maya',
  full_name: 'Maya Chen',
  email: 'maya@example.com',
  initials: 'MC',
  color: '#6546d8',
  role: 'owner',
}];

const activity = (overrides: Partial<ActivityItem> = {}): ActivityItem => ({
  id: 1,
  project: 7,
  user: 12,
  user_name: 'maya',
  user_full_name: 'Maya Chen',
  actor: { id: 12, display_name: 'Maya Chen', email: 'maya@example.com' },
  activity_type: 'moved',
  action: 'moved',
  description: 'Moved task Review API schema to In Review',
  summary: 'Moved task Review API schema to In Review',
  object_type: 'task',
  object_id: '42',
  target_name: 'Review API schema',
  metadata: {},
  created_at: new Date().toISOString(),
  ...overrides,
});

const response = (results: ActivityItem[], overrides: Partial<PaginatedActivityResponse> = {}): PaginatedActivityResponse => ({
  count: results.length,
  next: null,
  previous: null,
  results,
  ...overrides,
});

describe('ActivityPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(fetchProjectActivity).mockResolvedValue(response([activity()]));
  });

  it('renders loading and then live activity details grouped by date', async () => {
    let resolveRequest: (value: PaginatedActivityResponse) => void = () => undefined;
    vi.mocked(fetchProjectActivity).mockReturnValue(new Promise((resolve) => { resolveRequest = resolve; }));

    render(<ActivityPage project={project} teamMembers={teamMembers} onNavigate={vi.fn()} />);
    expect(screen.getByText('Loading project activity...')).toBeInTheDocument();

    resolveRequest(response([activity()]));
    expect(await screen.findByText('Moved task Review API schema to In Review')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Today' })).toBeInTheDocument();
    expect(screen.getAllByText('Maya Chen')).toHaveLength(2);
    expect(screen.getAllByText('Task')).toHaveLength(2);
  });

  it('distinguishes unfiltered and filtered empty states', async () => {
    vi.mocked(fetchProjectActivity).mockResolvedValue(response([]));
    const { unmount } = render(<ActivityPage project={project} teamMembers={teamMembers} onNavigate={vi.fn()} />);
    expect(await screen.findByText('No project activity yet.')).toBeInTheDocument();
    unmount();

    render(<ActivityPage project={project} teamMembers={teamMembers} onNavigate={vi.fn()} />);
    fireEvent.change(screen.getByPlaceholderText('Search activity'), { target: { value: 'missing' } });
    expect(await screen.findByText('No activity matches these filters.', {}, { timeout: 1500 })).toBeInTheDocument();
  });

  it('shows a retryable error state', async () => {
    vi.mocked(fetchProjectActivity).mockRejectedValueOnce(new Error('Request failed'));
    render(<ActivityPage project={project} teamMembers={teamMembers} onNavigate={vi.fn()} />);

    expect(await screen.findByText('Unable to load project activity.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(fetchProjectActivity).toHaveBeenCalledTimes(2));
  });

  it('sends filters to the API and clears them', async () => {
    render(<ActivityPage project={project} teamMembers={teamMembers} onNavigate={vi.fn()} />);
    await screen.findByText('Moved task Review API schema to In Review');

    fireEvent.change(screen.getByLabelText('Object type'), { target: { value: 'task' } });
    fireEvent.change(screen.getByLabelText('Action'), { target: { value: 'moved' } });
    fireEvent.change(screen.getByLabelText('Actor'), { target: { value: '12' } });
    fireEvent.change(screen.getByLabelText('From date'), { target: { value: '2026-06-01' } });
    fireEvent.change(screen.getByPlaceholderText('Search activity'), { target: { value: 'schema' } });

    await waitFor(() => expect(fetchProjectActivity).toHaveBeenLastCalledWith(7, expect.objectContaining({
      search: 'schema',
      object_type: 'task',
      action: 'moved',
      actor: '12',
      date_from: '2026-06-01',
      page: 1,
    })), { timeout: 1500 });

    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByPlaceholderText('Search activity')).toHaveValue('');
    expect(screen.getByLabelText('Object type')).toHaveValue('');
    await waitFor(() => expect(fetchProjectActivity).toHaveBeenLastCalledWith(7, expect.objectContaining({
      search: undefined,
      object_type: undefined,
      page: 1,
    })));
  });

  it('loads the next page and navigates safe targets', async () => {
    vi.mocked(fetchProjectActivity)
      .mockResolvedValueOnce(response([activity()], { count: 2, next: 'next' }))
      .mockResolvedValueOnce(response([activity({ id: 2, summary: 'Updated second task' })], { count: 2, previous: 'previous' }));
    const onNavigate = vi.fn();
    render(<ActivityPage project={project} teamMembers={teamMembers} onNavigate={onNavigate} />);
    await screen.findByText('Moved task Review API schema to In Review');

    fireEvent.click(screen.getByRole('button', { name: 'Review API schema' }));
    expect(onNavigate).toHaveBeenCalledWith('Tasks');

    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    expect(await screen.findByText('Updated second task')).toBeInTheDocument();
    expect(screen.getByText('Showing 2 of 2 activities')).toBeInTheDocument();
  });
});
