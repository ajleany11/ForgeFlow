import { beforeEach, describe, expect, it, vi } from 'vitest';
import api from './api';
import {
  addDiscussionComment,
  createDiscussion,
  getDiscussionComments,
  getDiscussions,
  updateDiscussionStatus,
  type CreateDiscussionPayload,
} from './discussionsApi';

vi.mock('./api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
  },
}));

describe('discussionsApi', () => {
  beforeEach(() => vi.clearAllMocks());

  it('fetches project discussions and thread comments from nested endpoints', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [] });

    await getDiscussions(7);
    await getDiscussionComments(7, 12);

    expect(api.get).toHaveBeenNthCalledWith(1, '/projects/7/discussions/');
    expect(api.get).toHaveBeenNthCalledWith(2, '/projects/7/discussions/12/comments/');
  });

  it('creates a discussion with its first message', async () => {
    const payload: CreateDiscussionPayload = {
      title: 'Review endpoint',
      target_type: 'endpoint',
      target_object_id: '12',
      target_label: 'Customer detail',
      body: 'Should this require approval?',
    };
    vi.mocked(api.post).mockResolvedValue({ data: { id: 3 } });

    await createDiscussion(7, payload);

    expect(api.post).toHaveBeenCalledWith('/projects/7/discussions/', payload);
  });

  it('adds comments and updates status', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { id: 4 } });
    vi.mocked(api.patch).mockResolvedValue({ data: { id: 12, status: 'resolved' } });

    await addDiscussionComment(7, 12, 'Looks good.');
    await updateDiscussionStatus(7, 12, 'resolved');

    expect(api.post).toHaveBeenCalledWith('/projects/7/discussions/12/comments/', {
      body: 'Looks good.',
    });
    expect(api.patch).toHaveBeenCalledWith('/projects/7/discussions/12/', {
      status: 'resolved',
    });
  });
});
