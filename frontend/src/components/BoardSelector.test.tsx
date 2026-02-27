import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BoardSelector } from './BoardSelector';

// Mock API functions
vi.mock('@/lib/api', () => ({
  apiGet: vi.fn(),
  apiPost: vi.fn(),
}));

import { apiGet, apiPost } from '@/lib/api';

describe('BoardSelector', () => {
  const mockBoards = [
    {
      id: 1,
      title: 'Board 1',
      description: 'First board',
      is_archived: false,
      column_count: 5,
      card_count: 10,
      created_at: '2026-02-27',
      updated_at: '2026-02-27',
    },
    {
      id: 2,
      title: 'Board 2',
      description: 'Second board',
      is_archived: false,
      column_count: 3,
      card_count: 5,
      created_at: '2026-02-27',
      updated_at: '2026-02-27',
    },
  ];

  const mockOnBoardChange = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    (apiGet as any).mockResolvedValue({
      ok: true,
      json: async () => ({ boards: mockBoards }),
    });
  });

  it('renders current board title', async () => {
    render(
      <BoardSelector currentBoardId={1} onBoardChange={mockOnBoardChange} />
    );

    await waitFor(() => {
      expect(screen.getByText('Board 1')).toBeDefined();
    });
  });

  it('shows "Select Board" when no board selected', () => {
    render(
      <BoardSelector currentBoardId={null} onBoardChange={mockOnBoardChange} />
    );

    expect(screen.getByText('Select Board')).toBeDefined();
  });

  it('opens dropdown on click', async () => {
    render(
      <BoardSelector currentBoardId={1} onBoardChange={mockOnBoardChange} />
    );

    await waitFor(() => {
      const button = screen.getByText('Board 1').closest('button');
      fireEvent.click(button!);
    });

    await waitFor(() => {
      expect(screen.getByText('Board 2')).toBeDefined();
    });
  });

  it('calls onBoardChange when selecting a board', async () => {
    render(
      <BoardSelector currentBoardId={1} onBoardChange={mockOnBoardChange} />
    );

    // Open dropdown
    await waitFor(() => {
      const button = screen.getByText('Board 1').closest('button');
      fireEvent.click(button!);
    });

    // Click on Board 2
    await waitFor(() => {
      const board2Button = screen.getByText('Board 2').closest('button');
      fireEvent.click(board2Button!);
    });

    expect(mockOnBoardChange).toHaveBeenCalledWith(2);
  });

  it('displays board metadata', async () => {
    render(
      <BoardSelector currentBoardId={1} onBoardChange={mockOnBoardChange} />
    );

    // Open dropdown
    await waitFor(() => {
      const button = screen.getByText('Board 1').closest('button');
      fireEvent.click(button!);
    });

    await waitFor(() => {
      expect(screen.getByText('5 columns')).toBeDefined();
      expect(screen.getByText('10 cards')).toBeDefined();
    });
  });

  it('opens create board modal', async () => {
    render(
      <BoardSelector currentBoardId={1} onBoardChange={mockOnBoardChange} />
    );

    // Open dropdown
    await waitFor(() => {
      const button = screen.getByText('Board 1').closest('button');
      fireEvent.click(button!);
    });

    // Click create button
    await waitFor(() => {
      const createButton = screen.getByText('Create New Board');
      fireEvent.click(createButton);
    });

    await waitFor(() => {
      expect(screen.getByText('Create New Board')).toBeDefined();
      expect(screen.getByPlaceholderText('e.g., Q1 Product Roadmap')).toBeDefined();
    });
  });

  it('creates a new board', async () => {
    const newBoard = { id: 3, title: 'New Board', description: 'New desc' };
    (apiPost as any).mockResolvedValue({
      ok: true,
      json: async () => newBoard,
    });

    render(
      <BoardSelector currentBoardId={1} onBoardChange={mockOnBoardChange} />
    );

    // Open dropdown and create modal
    await waitFor(() => {
      const button = screen.getByText('Board 1').closest('button');
      fireEvent.click(button!);
    });

    await waitFor(() => {
      fireEvent.click(screen.getByText('Create New Board'));
    });

    // Fill in form
    await waitFor(() => {
      const titleInput = screen.getByPlaceholderText('e.g., Q1 Product Roadmap');
      fireEvent.change(titleInput, { target: { value: 'New Board' } });
    });

    // Submit
    await waitFor(() => {
      const createButton = screen.getByText('Create Board');
      fireEvent.click(createButton);
    });

    await waitFor(() => {
      expect(apiPost).toHaveBeenCalledWith('/api/boards', {
        title: 'New Board',
        description: '',
        seed: true,
      });
      expect(mockOnBoardChange).toHaveBeenCalledWith(3);
    });
  });
});
