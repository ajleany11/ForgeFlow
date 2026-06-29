import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addDiscussionComment,
  createDiscussion,
  getDiscussionComments,
  getDiscussions,
  updateDiscussionStatus,
  type DiscussionComment,
  type DiscussionThread,
} from '../api/discussionsApi';
import { DiscussionsPage } from './DiscussionsPage';

vi.mock('../api/discussionsApi', () => ({
  addDiscussionComment: vi.fn(),
  createDiscussion: vi.fn(),
  getDiscussionComments: vi.fn(),
  getDiscussions: vi.fn(),
  updateDiscussionStatus: vi.fn(),
}));

const currentProject = {
  id: 7,
  name: 'Demo Project',
  slug: 'demo-project',
};

const openThread: DiscussionThread = {
  id: 12,
  project: 7,
  title: 'Review customer endpoint',
  target_type: 'endpoint',
  target_object_id: '42',
  target_label: 'PATCH /api/customers/:id/',
  status: 'open',
  created_by: 1,
  created_by_username: 'owner',
  created_by_full_name: 'Project Owner',
  comment_count: 1,
  latest_comment_body: 'Should this endpoint require approval?',
  created_at: '2026-06-28T12:00:00Z',
  updated_at: '2026-06-28T12:00:00Z',
  resolved_at: null,
};

const resolvedThread: DiscussionThread = {
  ...openThread,
  id: 13,
  title: 'Workflow naming decision',
  target_type: 'workflow',
  target_object_id: null,
  target_label: 'Customer onboarding',
  status: 'resolved',
  latest_comment_body: 'Decision recorded.',
  resolved_at: '2026-06-28T14:00:00Z',
};

const comments: DiscussionComment[] = [{
  id: 21,
  thread: 12,
  author: 1,
  author_username: 'owner',
  author_full_name: 'Project Owner',
  body: 'Should this endpoint require approval?',
  created_at: '2026-06-28T12:00:00Z',
  updated_at: '2026-06-28T12:00:00Z',
}];

describe('DiscussionsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getDiscussions).mockResolvedValue([openThread, resolvedThread]);
    vi.mocked(getDiscussionComments).mockResolvedValue(comments);
    vi.mocked(createDiscussion).mockResolvedValue({ ...openThread, id: 14, title: 'New topic' });
    vi.mocked(addDiscussionComment).mockResolvedValue({ ...comments[0], id: 22, body: 'Looks good.' });
    vi.mocked(updateDiscussionStatus).mockResolvedValue({ ...openThread, status: 'resolved' });
  });

  it('loads threads and shows the selected discussion with comments', async () => {
    render(<DiscussionsPage project={currentProject} />);

    expect(screen.getByRole('heading', { name: 'Discussions' })).toBeInTheDocument();
    expect((await screen.findAllByText('Review customer endpoint')).length).toBeGreaterThan(0);
    expect((await screen.findAllByText('Project Owner')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Should this endpoint require approval?').length).toBeGreaterThan(0);
  });

  it('filters by status, target type, and search text', async () => {
    render(<DiscussionsPage project={currentProject} />);
    await screen.findAllByText('Review customer endpoint');

    fireEvent.change(screen.getByLabelText('Filter by status'), { target: { value: 'all' } });
    expect(screen.getAllByText('Workflow naming decision').length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText('Filter by target type'), { target: { value: 'workflow' } });
    expect(screen.queryByText('Review customer endpoint')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Search discussions'), { target: { value: 'missing' } });
    expect(await screen.findByText('No discussions found')).toBeInTheDocument();
  });

  it('creates a targeted discussion from the modal', async () => {
    render(<DiscussionsPage project={currentProject} />);
    await screen.findAllByText('Review customer endpoint');
    fireEvent.click(screen.getByRole('button', { name: 'New Discussion' }));

    const dialog = screen.getByRole('dialog', { name: 'New Discussion' });
    fireEvent.change(within(dialog).getByLabelText('Title'), { target: { value: 'New topic' } });
    fireEvent.change(within(dialog).getByLabelText('Target type'), { target: { value: 'task' } });
    fireEvent.change(within(dialog).getByLabelText('First message'), { target: { value: 'Please review.' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create Discussion' }));

    await waitFor(() => expect(createDiscussion).toHaveBeenCalledWith(7, {
      title: 'New topic',
      target_type: 'task',
      target_object_id: null,
      target_label: '',
      body: 'Please review.',
    }));
  });

  it('adds a comment, refreshes data, and clears the successful draft', async () => {
    render(<DiscussionsPage project={currentProject} />);
    const textarea = await screen.findByLabelText('Add a comment');
    fireEvent.change(textarea, { target: { value: 'Looks good.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add Comment' }));

    await waitFor(() => expect(addDiscussionComment).toHaveBeenCalledWith(7, 12, 'Looks good.'));
    await waitFor(() => expect(textarea).toHaveValue(''));
  });

  it('allows owners to resolve but keeps reviewer status controls hidden', async () => {
    const { unmount } = render(<DiscussionsPage project={currentProject} />);
    await screen.findAllByText('Review customer endpoint');
    fireEvent.click(screen.getByRole('button', { name: 'Resolve' }));
    await waitFor(() => expect(updateDiscussionStatus).toHaveBeenCalledWith(7, 12, 'resolved'));

    unmount();
    render(<DiscussionsPage project={currentProject} isReviewer />);
    await screen.findAllByText('Review customer endpoint');
    expect(screen.queryByRole('button', { name: 'Resolve' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'New Discussion' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add Comment' })).toBeInTheDocument();
  });

  it('reopens a resolved discussion', async () => {
    vi.mocked(getDiscussions).mockResolvedValue([resolvedThread]);
    render(<DiscussionsPage project={currentProject} />);
    fireEvent.change(screen.getByLabelText('Filter by status'), { target: { value: 'resolved' } });

    const reopenButton = await screen.findByRole('button', { name: 'Reopen' });
    fireEvent.click(reopenButton);

    await waitFor(() => expect(updateDiscussionStatus).toHaveBeenCalledWith(7, 13, 'open'));
  });

  it('preserves the comment draft when submission fails', async () => {
    vi.mocked(addDiscussionComment).mockRejectedValueOnce(new Error('Request failed'));
    render(<DiscussionsPage project={currentProject} />);
    const textarea = await screen.findByLabelText('Add a comment');
    await screen.findAllByText('Project Owner');
    fireEvent.change(textarea, { target: { value: 'Keep this draft.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add Comment' }));

    expect(await screen.findByText('Unable to add your comment. Your draft has been preserved.')).toBeInTheDocument();
    expect(textarea).toHaveValue('Keep this draft.');
  });
});
