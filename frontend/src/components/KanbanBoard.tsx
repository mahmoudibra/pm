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
import { BoardSelector } from "@/components/BoardSelector";
import { ActivityFeed } from "@/components/ActivityFeed";
import { SearchBar } from "@/components/SearchBar";
import { ExportImport } from "@/components/ExportImport";
import { Dashboard } from "@/components/Dashboard";
import { BulkActions } from "@/components/BulkActions";
import { useKeyboardShortcuts, ShortcutHelp } from "@/hooks/useKeyboardShortcuts";
import { apiGet, apiPost, apiPut, apiPatch, apiDelete } from "@/lib/api";
import { Button, Input } from "@/design-system";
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
  const [currentBoardId, setCurrentBoardId] = useState<number | null>(null);
  const [boardTitle, setBoardTitle] = useState<string>("Kanban Studio");
  const [boardDescription, setBoardDescription] = useState<string>("");
  const boardRef = useRef<BoardData | null>(null);
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [activityOpen, setActivityOpen] = useState(false);
  const [dashboardOpen, setDashboardOpen] = useState(false);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [addingColumn, setAddingColumn] = useState(false);
  const [newColumnTitle, setNewColumnTitle] = useState("");
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [selectedCards, setSelectedCards] = useState<Set<string>>(new Set());
  const [selectionMode, setSelectionMode] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    })
  );

  const fetchBoard = useCallback(async (boardId: number | null = null) => {
    const url = boardId ? `/api/board?board_id=${boardId}` : "/api/board";
    const res = await apiGet(url);
    if (res.ok) {
      const data = await res.json();
      setBoard(apiBoardToBoardData(data.columns, data.tags));
      if (data.board) {
        setCurrentBoardId(data.board.id);
        setBoardTitle(data.board.title);
        setBoardDescription(data.board.description || "");
      }
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- data fetching on mount is standard
    fetchBoard();
  }, [fetchBoard]);

  useEffect(() => {
    boardRef.current = board;
  }, [board]);

  // Keyboard shortcuts
  useKeyboardShortcuts([
    {
      key: "k",
      ctrl: true,
      action: () => {
        const searchInput = document.querySelector('input[placeholder="Search cards..."]') as HTMLInputElement;
        searchInput?.focus();
      },
      description: "Focus search",
    },
    {
      key: "n",
      ctrl: true,
      action: () => {
        if (board && board.columns.length > 0) {
          const firstAddButton = document.querySelector('button:has-text("Add a card")') as HTMLButtonElement;
          firstAddButton?.click();
        }
      },
      description: "New card",
    },
    {
      key: "b",
      ctrl: true,
      action: () => {
        const boardButton = document.querySelector('button:has([class*="dashboard"])') as HTMLButtonElement;
        boardButton?.click();
      },
      description: "Board selector",
    },
    {
      key: "/",
      ctrl: true,
      action: () => {
        setChatOpen(true);
      },
      description: "Open AI chat",
    },
    {
      key: "e",
      ctrl: true,
      action: () => {
        setActivityOpen(true);
      },
      description: "Activity feed",
    },
    {
      key: "s",
      ctrl: true,
      action: () => {
        setSelectionMode(!selectionMode);
        if (selectionMode) {
          setSelectedCards(new Set());
        }
      },
      description: "Toggle selection mode",
    },
    {
      key: "?",
      action: () => {
        setShowShortcuts(true);
      },
      description: "Show shortcuts",
    },
  ]);

  const handleCardClick = (cardId: string) => {
    if (selectionMode) {
      setSelectedCards((prev) => {
        const newSet = new Set(prev);
        if (newSet.has(cardId)) {
          newSet.delete(cardId);
        } else {
          newSet.add(cardId);
        }
        return newSet;
      });
    } else {
      setSelectedCardId(cardId);
    }
  };

  const handleBoardChange = async (boardId: number) => {
    await fetchBoard(boardId);
  };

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
    await fetchBoard(currentBoardId);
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
      await fetchBoard(currentBoardId);
    }
  };

  const handleAddCard = async (columnId: string, title: string, details: string) => {
    try {
      await apiPost("/api/cards", {
        column_id: Number(columnId),
        title,
        details: details || "",
        priority: "medium",
      });
    } catch {
      await fetchBoard(currentBoardId);
    }
    await fetchBoard(currentBoardId);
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
    await fetchBoard(currentBoardId);
  };

  const handleUpdateCard = async (
    cardId: string,
    title: string,
    details: string,
    priority?: string,
    due_date?: string | null
  ) => {
    setBoard((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        cards: {
          ...prev.cards,
          [cardId]: {
            ...prev.cards[cardId],
            title,
            details,
            ...(priority && { priority }),
            ...(due_date !== undefined && { due_date }),
          },
        },
      };
    });
    try {
      const payload: any = { title, details };
      if (priority) payload.priority = priority;
      if (due_date !== undefined) payload.due_date = due_date;
      await apiPut(`/api/cards/${cardId}`, payload);
    } catch {
      await fetchBoard(currentBoardId);
    }
  };

  const handleAddColumn = async () => {
    const title = newColumnTitle.trim();
    if (!title || !currentBoardId) return;
    try {
      await apiPost("/api/columns", { board_id: currentBoardId, title });
    } catch {
      await fetchBoard(currentBoardId);
    }
    setNewColumnTitle("");
    setAddingColumn(false);
    await fetchBoard(currentBoardId);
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
    await fetchBoard(currentBoardId);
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

      <main className="relative mx-auto flex min-h-screen max-w-[1600px] flex-col gap-4 px-4 pb-8 pt-6 sm:gap-8 sm:px-8 sm:pb-16 sm:pt-10">
        <header className="flex flex-col gap-4 rounded-3xl border border-[var(--stroke)] bg-white/90 p-4 shadow-[var(--elevation-3)] backdrop-blur sm:gap-6 sm:rounded-[32px] sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between sm:gap-6">
            <div className="flex-1 min-w-[250px]">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <BoardSelector
                  currentBoardId={currentBoardId}
                  onBoardChange={handleBoardChange}
                />
                <p className="text-xs font-semibold uppercase tracking-[0.35em] text-[var(--gray-text)]">
                  Multi-Board Kanban
                </p>
              </div>
              <h1 className="mt-3 font-display text-2xl font-semibold text-[var(--navy-dark)] sm:text-4xl">
                {boardTitle}
              </h1>
              {boardDescription && (
                <p className="mt-2 text-sm leading-relaxed text-[var(--gray-text)] sm:mt-3 sm:max-w-2xl">
                  {boardDescription}
                </p>
              )}
            </div>
            <div className="flex flex-col gap-4 sm:items-end">
              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                <span className="text-sm font-medium text-[var(--gray-text)]">{username}</span>
                <ExportImport
                  boardId={currentBoardId}
                  onImportComplete={() => fetchBoard()}
                />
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
                  color="primary"
                  size="small"
                  onClick={() => setActivityOpen(true)}
                >
                  Activity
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
              <div className="rounded-2xl border border-[var(--stroke)] bg-gradient-to-br from-[var(--surface)] to-white px-4 py-3 shadow-[var(--elevation-1)] sm:px-6 sm:py-4">
                <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[var(--gray-text)]">
                  Focus
                </p>
                <button
                  onClick={() => setDashboardOpen(true)}
                  className="mt-2 text-left transition hover:opacity-80"
                >
                  <p className="text-base font-semibold text-[var(--primary-blue)] sm:text-lg">
                    {board.columns.length} columns • {Object.keys(board.cards).length} cards
                  </p>
                  <p className="text-xs text-[var(--gray-text)]">Click for analytics</p>
                </button>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            {board.columns.map((column) => (
              <div
                key={column.id}
                className="flex items-center gap-2 rounded-full border border-[var(--stroke)] bg-gradient-to-r from-[var(--surface)] to-white px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--navy-dark)] shadow-[var(--elevation-1)] sm:px-4 sm:py-2"
              >
                <span className="h-2 w-2 rounded-full bg-[var(--accent-yellow)]" />
                <span className="hidden sm:inline">{column.title}</span>
                <span className="sm:hidden">{column.title.slice(0, 8)}</span>
              </div>
            ))}
          </div>

          {/* Search Bar */}
          <div className="mt-2 sm:mt-4">
            <SearchBar
              boardId={currentBoardId}
              onCardClick={(cardId) => setSelectedCardId(cardId)}
            />
          </div>
        </header>

        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
        >
          <section
            className="grid gap-4 sm:gap-6"
            style={{
              gridTemplateColumns: window.innerWidth < 640
                ? '1fr'
                : `repeat(${colCount + 1}, minmax(280px, 1fr))`
            }}
          >
            {board.columns.map((column) => (
              <KanbanColumn
                key={column.id}
                column={column}
                cards={column.cardIds.map((cardId) => board.cards[cardId]).filter(Boolean)}
                onRename={handleRenameColumn}
                onAddCard={handleAddCard}
                onDeleteCard={handleDeleteCard}
                onClickCard={handleCardClick}
                onDeleteColumn={handleDeleteColumn}
                selectedCards={selectedCards}
                selectionMode={selectionMode}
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
          boardId={currentBoardId}
          onSave={handleUpdateCard}
          onClose={() => setSelectedCardId(null)}
          onRefresh={() => fetchBoard(currentBoardId)}
        />
      )}

      <ChatSidebar
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        onBoardUpdated={() => fetchBoard(currentBoardId)}
        boardId={currentBoardId}
      />

      <ActivityFeed
        boardId={currentBoardId}
        open={activityOpen}
        onClose={() => setActivityOpen(false)}
      />

      <Dashboard
        boardId={currentBoardId}
        open={dashboardOpen}
        onClose={() => setDashboardOpen(false)}
      />

      <BulkActions
        selectedCards={selectedCards}
        columns={board.columns}
        boardId={currentBoardId}
        onClearSelection={() => {
          setSelectedCards(new Set());
          setSelectionMode(false);
        }}
        onRefresh={() => fetchBoard(currentBoardId)}
      />

      <ShortcutHelp
        open={showShortcuts}
        onClose={() => setShowShortcuts(false)}
      />

      {/* Selection Mode Indicator */}
      {selectionMode && (
        <div className="fixed left-8 top-8 z-30 rounded-xl border border-[var(--primary-blue)] bg-blue-50 px-4 py-2 shadow-lg">
          <p className="text-sm font-semibold text-blue-900">
            Selection Mode Active - Click cards to select
          </p>
        </div>
      )}
    </div>
  );
};
