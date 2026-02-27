import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Comments } from './Comments';

// Mock API functions
vi.mock('@/lib/api', () => ({
  apiGet: vi.fn(),
  apiPost: vi.fn(),
  apiPut: vi.fn(),
  apiDelete: vi.fn(),
}));

import { apiGet, apiPost, apiPut, apiDelete } from '@/lib/api';

describe('Comments', () => {
  const mockComments = [
    {
      id: 1,
      content: 'First comment',
      user: { id: 1, username: 'user1' },
      created_at: '2026-02-27T10:00:00',
      updated_at: '2026-02-27T10:00:00',
    },
    {
      id: 2,
      content: 'Second comment',
      user: { id: 2, username: 'user2' },
      created_at: '2026-02-27T11:00:00',
      updated_at: '2026-02-27T11:00:00',
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    (apiGet as any).mockResolvedValue({
      ok: true,
      json: async () => ({ comments: mockComments }),
    });
  });

  it('loads and displays comments', async () => {
    render(<Comments cardId="1" />);

    await waitFor(() => {
      expect(screen.getByText('First comment')).toBeDefined();
      expect(screen.getByText('Second comment')).toBeDefined();
    });
  });

  it('displays comment count', async () => {
    render(<Comments cardId="1" />);

    await waitFor(() => {
      expect(screen.getByText('Comments (2)')).toBeDefined();
    });
  });

  it('displays user avatars', async () => {
    render(<Comments cardId="1" />);

    await waitFor(() => {
      expect(screen.getByText('U')).toBeDefined(); // user1 initial
    });
  });

  it('adds a new comment', async () => {
    const newComment = {
      id: 3,
      content: 'New comment',
      user: { id: 1, username: 'user1' },
      created_at: '2026-02-27T12:00:00',
      updated_at: '2026-02-27T12:00:00',
    };

    (apiPost as any).mockResolvedValue({
      ok: true,
      json: async () => newComment,
    });

    render(<Comments cardId="1" />);

    await waitFor(() => {
      const textarea = screen.getByPlaceholderText('Add a comment...');
      fireEvent.change(textarea, { target: { value: 'New comment' } });
    });

    const addButton = screen.getByText('Add Comment');
    fireEvent.click(addButton);

    await waitFor(() => {
      expect(apiPost).toHaveBeenCalledWith('/api/cards/1/comments', {
        content: 'New comment',
      });
    });
  });

  it('edits a comment', async () => {
    (apiPut as any).mockResolvedValue({
      ok: true,
      json: async () => ({}),
    });

    render(<Comments cardId="1" />);

    await waitFor(() => {
      const editButtons = screen.getAllByLabelText('Edit comment');
      fireEvent.click(editButtons[0]);
    });

    await waitFor(() => {
      const textarea = screen.getAllByRole('textbox')[0];
      fireEvent.change(textarea, { target: { value: 'Edited comment' } });
    });

    await waitFor(() => {
      const saveButton = screen.getByText('Save');
      fireEvent.click(saveButton);
    });

    await waitFor(() => {
      expect(apiPut).toHaveBeenCalledWith('/api/comments/1', {
        content: 'Edited comment',
      });
    });
  });

  it('deletes a comment with confirmation', async () => {
    global.confirm = vi.fn(() => true);
    (apiDelete as any).mockResolvedValue({
      ok: true,
      json: async () => ({}),
    });

    render(<Comments cardId="1" />);

    await waitFor(() => {
      const deleteButtons = screen.getAllByLabelText('Delete comment');
      fireEvent.click(deleteButtons[0]);
    });

    expect(global.confirm).toHaveBeenCalled();
    await waitFor(() => {
      expect(apiDelete).toHaveBeenCalledWith('/api/comments/1');
    });
  });

  it('shows empty state when no comments', async () => {
    (apiGet as any).mockResolvedValue({
      ok: true,
      json: async () => ({ comments: [] }),
    });

    render(<Comments cardId="1" />);

    await waitFor(() => {
      expect(screen.getByText('No comments yet. Be the first to comment!')).toBeDefined();
    });
  });

  it('disables add button when comment is empty', () => {
    render(<Comments cardId="1" />);

    const addButton = screen.getByText('Add Comment');
    expect((addButton as HTMLButtonElement).disabled).toBe(true);
  });

  it('enables add button when comment has text', async () => {
    render(<Comments cardId="1" />);

    const textarea = screen.getByPlaceholderText('Add a comment...');
    fireEvent.change(textarea, { target: { value: 'Test' } });

    await waitFor(() => {
      const addButton = screen.getByText('Add Comment');
      expect((addButton as HTMLButtonElement).disabled).toBe(false);
    });
  });
});
