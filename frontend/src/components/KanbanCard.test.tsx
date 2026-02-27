import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { KanbanCard } from './KanbanCard';
import type { Card } from '@/lib/kanban';

// Mock dnd-kit
vi.mock('@dnd-kit/sortable', () => ({
  useSortable: () => ({
    attributes: {},
    listeners: {},
    setNodeRef: vi.fn(),
    transform: null,
    transition: null,
    isDragging: false,
  }),
}));

describe('KanbanCard', () => {
  const mockCard: Card = {
    id: '1',
    title: 'Test Card',
    details: 'Test details',
    priority: 'high',
    due_date: '2026-03-15',
  };

  const mockOnDelete = vi.fn();
  const mockOnClick = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders card title', () => {
    render(
      <KanbanCard card={mockCard} onDelete={mockOnDelete} onClick={mockOnClick} />
    );

    expect(screen.getByText('Test Card')).toBeDefined();
  });

  it('renders card details', () => {
    render(
      <KanbanCard card={mockCard} onDelete={mockOnDelete} onClick={mockOnClick} />
    );

    expect(screen.getByText('Test details')).toBeDefined();
  });

  it('displays priority badge for high priority', () => {
    render(
      <KanbanCard card={mockCard} onDelete={mockOnDelete} onClick={mockOnClick} />
    );

    expect(screen.getByText('High')).toBeDefined();
  });

  it('does not display badge for medium priority', () => {
    const mediumCard = { ...mockCard, priority: 'medium' };
    render(
      <KanbanCard card={mediumCard} onDelete={mockOnDelete} onClick={mockOnClick} />
    );

    expect(screen.queryByText('Medium')).toBeNull();
  });

  it('displays due date', () => {
    render(
      <KanbanCard card={mockCard} onDelete={mockOnDelete} onClick={mockOnClick} />
    );

    expect(screen.getByText('Mar 15')).toBeDefined();
  });

  it('displays assigned user', () => {
    const cardWithUser = {
      ...mockCard,
      assigned_user: { id: 1, username: 'testuser' },
    };

    render(
      <KanbanCard card={cardWithUser} onDelete={mockOnDelete} onClick={mockOnClick} />
    );

    expect(screen.getByText('testuser')).toBeDefined();
    expect(screen.getByText('T')).toBeDefined(); // Initial
  });

  it('shows urgent priority badge', () => {
    const urgentCard = { ...mockCard, priority: 'urgent' };
    render(
      <KanbanCard card={urgentCard} onDelete={mockOnDelete} onClick={mockOnClick} />
    );

    expect(screen.getByText('Urgent')).toBeDefined();
  });

  it('shows low priority badge', () => {
    const lowCard = { ...mockCard, priority: 'low' };
    render(
      <KanbanCard card={lowCard} onDelete={mockOnDelete} onClick={mockOnClick} />
    );

    expect(screen.getByText('Low')).toBeDefined();
  });

  it('formats due date as "Today" for today', () => {
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];
    const cardDueToday = { ...mockCard, due_date: todayStr };

    render(
      <KanbanCard card={cardDueToday} onDelete={mockOnDelete} onClick={mockOnClick} />
    );

    expect(screen.getByText('Today')).toBeDefined();
  });

  it('formats due date as "Tomorrow" for tomorrow', () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split('T')[0];
    const cardDueTomorrow = { ...mockCard, due_date: tomorrowStr };

    render(
      <KanbanCard card={cardDueTomorrow} onDelete={mockOnDelete} onClick={mockOnClick} />
    );

    expect(screen.getByText('Tomorrow')).toBeDefined();
  });
});
