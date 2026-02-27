"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  closestCorners,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { KanbanColumn } from "@/components/KanbanColumn";
import { KanbanCardPreview } from "@/components/KanbanCardPreview";
import { CardDetailModal } from "@/components/CardDetailModal";
import { ChatSidebar } from "@/components/ChatSidebar";
import { apiGet, apiPost, apiPut, apiPatch, apiDelete } from "@/lib/api";
import { Button, Input, Icon } from "@/design-system";
import {
  apiBoardToBoardData,
  moveCardLocally,
  resolveMove,
  type BoardData,
} from "@/lib/kanban";

export const KanbanBoard = ({
  username,
  onLogout,
}: {
  username: string;
  onLogout: () => void;
}) => {
  const [board, setBoard] = useState<BoardData | null>(null);
  const boardRef = useRef<BoardData | null>(null);
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [addingColumn, setAddingColumn] = useState(false);
  const [newColumnTitle, setNewColumnTitle] = useState("");

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    })
  );

  const fetchBoard = useCallback(async () => {
    const res = await apiGet("/api/board");
    if (res.ok) {
      const data = await res.json();
      setBoard(apiBoardToBoardData(data.columns));
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- data fetching on mount is standard
    fetchBoard();
  }, [fetchBoard]);

  useEffect(() => {
    boardRef.current = board;
  }, [board]);

  const handleDragStart = (event: DragStartEvent) => {
    setActiveCardId(event.active.id as string);
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over || !board) return;

    const activeId = active.id as string;
    const overId = over.id as string;
    if (activeId === overId) return;

    setBoard((prev) => {
      if (!prev) return prev;
      return moveCardLocally(prev, activeId, overId);
    });
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveCardId(null);
    if (!over || !boardRef.current) return;

    const activeId = active.id as string;
    const overId = over.id as string;

    const move = resolveMove(boardRef.current.columns, activeId, overId);
    if (!move) return;

    await apiPatch("/api/cards/move", {
      card_id: move.cardId,
      target_column_id: move.targetColumnId,
      target_position: move.targetPosition,
    });
    await fetchBoard();
  };

  const handleRenameColumn = async (columnId: string, title: string) => {
    setBoard((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        columns: prev.columns.map((col) =>
          col.id === columnId ? { ...col, title } : col
        ),
      };
    });
    try {
      await apiPut(`/api/columns/${columnId}`, { title });
    } catch {
      await fetchBoard();
    }
  };

  const handleAddCard = async (columnId: string, title: string, details: string) => {
    try {
      await apiPost("/api/cards", {
        column_id: Number(columnId),
        title,
        details: details || "",
      });
    } catch {
      await fetchBoard();
    }
    await fetchBoard();
  };

  const handleDeleteCard = async (columnId: string, cardId: string) => {
    setBoard((prev) => {
      if (!prev) return prev;
      const remainingCards = Object.fromEntries(
        Object.entries(prev.cards).filter(([id]) => id !== cardId)
      );
      return {
        ...prev,
        cards: remainingCards,
        columns: prev.columns.map((col) =>
          col.id === columnId
            ? { ...col, cardIds: col.cardIds.filter((id) => id !== cardId) }
            : col
        ),
      };
    });
    try {
      await apiDelete(`/api/cards/${cardId}`);
    } catch {
      // Rollback handled by fetchBoard below
    }
    await fetchBoard();
  };

  const handleUpdateCard = async (cardId: string, title: string, details: string) => {
    setBoard((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        cards: {
          ...prev.cards,
          [cardId]: { ...prev.cards[cardId], title, details },
        },
      };
    });
    try {
      await apiPut(`/api/cards/${cardId}`, { title, details });
    } catch {
      await fetchBoard();
    }
  };

  const handleAddColumn = async () => {
    const title = newColumnTitle.trim();
    if (!title) return;
    try {
      await apiPost("/api/columns", { title });
    } catch {
      await fetchBoard();
    }
    setNewColumnTitle("");
    setAddingColumn(false);
    await fetchBoard();
  };

  const handleDeleteColumn = async (columnId: string) => {
    setBoard((prev) => {
      if (!prev) return prev;
      const col = prev.columns.find((c) => c.id === columnId);
      if (!col) return prev;
      const cardIdsToRemove = new Set(col.cardIds);
      const remainingCards = Object.fromEntries(
        Object.entries(prev.cards).filter(([id]) => !cardIdsToRemove.has(id))
      );
      return {
        ...prev,
        cards: remainingCards,
        columns: prev.columns.filter((c) => c.id !== columnId),
      };
    });
    try {
      await apiDelete(`/api/columns/${columnId}`);
    } catch {
      // Rollback handled by fetchBoard below
    }
    await fetchBoard();
  };

  const activeCard = board && activeCardId ? board.cards[activeCardId] : null;
  const selectedCard = board && selectedCardId ? board.cards[selectedCardId] : null;

  if (!board) return null;

  // Dynamic grid columns based on board column count + add button
  const colCount = board.columns.length;

  return (
    <div className="relative overflow-hidden">
      <div className="pointer-events-none absolute left-0 top-0 h-[420px] w-[420px] -translate-x-1/3 -translate-y-1/3 rounded-full bg-[radial-gradient(circle,_rgba(32,157,215,0.25)_0%,_rgba(32,157,215,0.05)_55%,_transparent_70%)]" />
      <div className="pointer-events-none absolute bottom-0 right-0 h-[520px] w-[520px] translate-x-1/4 translate-y-1/4 rounded-full bg-[radial-gradient(circle,_rgba(117,57,145,0.18)_0%,_rgba(117,57,145,0.05)_55%,_transparent_75%)]" />

      <main className="relative mx-auto flex min-h-screen max-w-[1600px] flex-col gap-8 px-8 pb-16 pt-10">
        <header className="flex flex-col gap-6 rounded-[32px] border border-[var(--stroke)] bg-white/90 p-8 shadow-[var(--elevation-3)] backdrop-blur">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="flex-1 min-w-[300px]">
              <p className="text-xs font-semibold uppercase tracking-[0.35em] text-[var(--gray-text)]">
                Single Board Kanban
              </p>
              <h1 className="mt-3 font-display text-4xl font-semibold text-[var(--navy-dark)]">
                Kanban Studio
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--gray-text)]">
                Keep momentum visible. Rename columns, drag cards between stages,
                and capture quick notes without getting buried in settings.
              </p>
            </div>
            <div className="flex flex-col items-end gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-sm font-medium text-[var(--gray-text)]">{username}</span>
                <Button
                  variant="filled"
                  color="primary"
                  size="small"
                  startIcon="chat"
                  onClick={() => setChatOpen(true)}
                >
                  AI Chat
                </Button>
                <Button
                  variant="outlined"
                  color="neutral"
                  size="small"
                  onClick={onLogout}
                >
                  Logout
                </Button>
              </div>
              <div className="rounded-2xl border border-[var(--stroke)] bg-gradient-to-br from-[var(--surface)] to-white px-6 py-4 shadow-[var(--elevation-1)]">
                <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[var(--gray-text)]">
                  Focus
                </p>
                <p className="mt-2 text-lg font-semibold text-[var(--primary-blue)]">
                  One board. Five columns. Zero clutter.
                </p>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {board.columns.map((column) => (
              <div
                key={column.id}
                className="flex items-center gap-2 rounded-full border border-[var(--stroke)] bg-gradient-to-r from-[var(--surface)] to-white px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--navy-dark)] shadow-[var(--elevation-1)]"
              >
                <span className="h-2 w-2 rounded-full bg-[var(--accent-yellow)]" />
                {column.title}
              </div>
            ))}
          </div>
        </header>

        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
        >
          <section className="grid gap-6" style={{ gridTemplateColumns: `repeat(${colCount + 1}, minmax(280px, 1fr))` }}>
            {board.columns.map((column) => (
              <KanbanColumn
                key={column.id}
                column={column}
                cards={column.cardIds.map((cardId) => board.cards[cardId]).filter(Boolean)}
                onRename={handleRenameColumn}
                onAddCard={handleAddCard}
                onDeleteCard={handleDeleteCard}
                onClickCard={(cardId) => setSelectedCardId(cardId)}
                onDeleteColumn={handleDeleteColumn}
              />
            ))}

            {/* Add column */}
            <div className="flex min-h-[520px] flex-col items-center justify-center rounded-3xl border border-dashed border-[var(--stroke)] bg-gradient-to-br from-[var(--surface)]/50 to-white/50 p-6">
              {addingColumn ? (
                <div className="flex w-full flex-col gap-3 px-2">
                  <Input
                    value={newColumnTitle}
                    onChange={(e) => setNewColumnTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleAddColumn();
                      if (e.key === "Escape") {
                        setAddingColumn(false);
                        setNewColumnTitle("");
                      }
                    }}
                    placeholder="Column title"
                    size="small"
                    autoFocus
                  />
                  <div className="flex gap-2">
                    <Button
                      variant="filled"
                      color="secondary"
                      size="small"
                      onClick={handleAddColumn}
                    >
                      Add
                    </Button>
                    <Button
                      variant="outlined"
                      color="neutral"
                      size="small"
                      onClick={() => {
                        setAddingColumn(false);
                        setNewColumnTitle("");
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <Button
                  variant="text"
                  color="primary"
                  size="small"
                  startIcon="add"
                  onClick={() => setAddingColumn(true)}
                >
                  Add column
                </Button>
              )}
            </div>
          </section>
          <DragOverlay>
            {activeCard ? (
              <div className="w-[280px]">
                <KanbanCardPreview card={activeCard} />
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      </main>

      {selectedCard && (
        <CardDetailModal
          card={selectedCard}
          onSave={handleUpdateCard}
          onClose={() => setSelectedCardId(null)}
        />
      )}

      <ChatSidebar
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        onBoardUpdated={fetchBoard}
      />
    </div>
  );
};
