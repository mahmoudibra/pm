export type Card = {
  id: string;
  title: string;
  details: string;
  priority?: string;
  due_date?: string | null;
  assigned_user?: {
    id: number;
    username: string;
  };
  tags?: Array<{
    id: number;
    name: string;
    color: string;
  }>;
};

export type Column = {
  id: string;
  title: string;
  cardIds: string[];
};

export type BoardData = {
  columns: Column[];
  cards: Record<string, Card>;
  tags?: Array<{
    id: number;
    name: string;
    color: string;
  }>;
};

interface ApiCard {
  id: number;
  title: string;
  details: string;
  position: number;
  priority?: string;
  due_date?: string | null;
  assigned_user?: {
    id: number;
    username: string;
  };
  tags?: Array<{
    id: number;
    name: string;
    color: string;
  }>;
}

interface ApiColumn {
  id: number;
  title: string;
  position: number;
  cards: ApiCard[];
}

export function apiBoardToBoardData(
  apiColumns: ApiColumn[],
  tags?: Array<{ id: number; name: string; color: string }>
): BoardData {
  const cards: Record<string, Card> = {};
  const columns: Column[] = apiColumns.map((col) => {
    const cardIds = col.cards.map((c) => {
      const cardId = String(c.id);
      cards[cardId] = {
        id: cardId,
        title: c.title,
        details: c.details,
        priority: c.priority,
        due_date: c.due_date,
        assigned_user: c.assigned_user,
        tags: c.tags || [],
      };
      return cardId;
    });
    return { id: String(col.id), title: col.title, cardIds };
  });
  return { columns, cards, tags };
}

const isColumnId = (columns: Column[], id: string) =>
  columns.some((column) => column.id === id);

function buildCardColumnMap(columns: Column[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const col of columns) {
    for (const cardId of col.cardIds) {
      map.set(cardId, col.id);
    }
  }
  return map;
}

const findColumnId = (columns: Column[], id: string, cardMap?: Map<string, string>) => {
  if (isColumnId(columns, id)) {
    return id;
  }
  if (cardMap) {
    return cardMap.get(id);
  }
  return columns.find((column) => column.cardIds.includes(id))?.id;
};

export function moveCardLocally(
  board: BoardData,
  activeId: string,
  overId: string
): BoardData {
  const cardMap = buildCardColumnMap(board.columns);
  const activeColumnId = findColumnId(board.columns, activeId, cardMap);
  const overColumnId = findColumnId(board.columns, overId, cardMap);
  if (!activeColumnId || !overColumnId) return board;

  // Same column reorder
  if (activeColumnId === overColumnId) {
    const column = board.columns.find((c) => c.id === activeColumnId)!;
    const oldIndex = column.cardIds.indexOf(activeId);
    let newIndex: number;
    if (isColumnId(board.columns, overId)) {
      newIndex = column.cardIds.length - 1;
    } else {
      newIndex = column.cardIds.indexOf(overId);
    }
    if (oldIndex === -1 || newIndex === -1 || oldIndex === newIndex) return board;

    const newCardIds = [...column.cardIds];
    newCardIds.splice(oldIndex, 1);
    newCardIds.splice(newIndex, 0, activeId);

    return {
      ...board,
      columns: board.columns.map((c) =>
        c.id === activeColumnId ? { ...c, cardIds: newCardIds } : c
      ),
    };
  }

  // Cross-column move
  const sourceCol = board.columns.find((c) => c.id === activeColumnId)!;
  const targetCol = board.columns.find((c) => c.id === overColumnId)!;

  const newSourceCardIds = sourceCol.cardIds.filter((id) => id !== activeId);
  const newTargetCardIds = [...targetCol.cardIds];

  if (isColumnId(board.columns, overId)) {
    newTargetCardIds.push(activeId);
  } else {
    const overIndex = newTargetCardIds.indexOf(overId);
    const insertIndex = overIndex === -1 ? newTargetCardIds.length : overIndex;
    newTargetCardIds.splice(insertIndex, 0, activeId);
  }

  return {
    ...board,
    columns: board.columns.map((c) => {
      if (c.id === activeColumnId) return { ...c, cardIds: newSourceCardIds };
      if (c.id === overColumnId) return { ...c, cardIds: newTargetCardIds };
      return c;
    }),
  };
}

export function resolveMove(
  columns: Column[],
  activeId: string,
  overId: string
): { cardId: number; targetColumnId: number; targetPosition: number } | null {
  const cardMap = buildCardColumnMap(columns);
  const activeColumnId = findColumnId(columns, activeId, cardMap);
  const overColumnId = findColumnId(columns, overId, cardMap);
  if (!activeColumnId || !overColumnId) return null;

  const overColumn = columns.find((c) => c.id === overColumnId);
  if (!overColumn) return null;

  let targetPosition: number;
  if (isColumnId(columns, overId)) {
    // Dropped on column itself -> append to end
    const filtered = overColumn.cardIds.filter((id) => id !== activeId);
    targetPosition = filtered.length;
  } else {
    // Dropped on a card -> take its position
    const filtered = overColumn.cardIds.filter((id) => id !== activeId);
    const overIndex = filtered.indexOf(overId);
    targetPosition = overIndex === -1 ? filtered.length : overIndex;
  }

  return {
    cardId: Number(activeId),
    targetColumnId: Number(overColumnId),
    targetPosition,
  };
}
