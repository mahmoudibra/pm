"use client";

import { useState, useEffect } from "react";
import { apiGet, apiPost, apiPut, apiDelete } from "@/lib/api";
import { Button, Input, Icon } from "@/design-system";

interface Board {
  id: number;
  title: string;
  description: string;
  is_archived: boolean;
  column_count: number;
  card_count: number;
  created_at: string;
  updated_at: string;
}

interface BoardSelectorProps {
  currentBoardId: number | null;
  onBoardChange: (boardId: number) => void;
}

export const BoardSelector = ({ currentBoardId, onBoardChange }: BoardSelectorProps) => {
  const [boards, setBoards] = useState<Board[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newBoardTitle, setNewBoardTitle] = useState("");
  const [newBoardDescription, setNewBoardDescription] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  const currentBoard = boards.find((b) => b.id === currentBoardId);

  const fetchBoards = async () => {
    const res = await apiGet("/api/boards");
    if (res.ok) {
      const data = await res.json();
      setBoards(data.boards);
    }
  };

  useEffect(() => {
    fetchBoards();
  }, []);

  const handleCreateBoard = async () => {
    if (!newBoardTitle.trim()) return;

    setIsCreating(true);
    try {
      const res = await apiPost("/api/boards", {
        title: newBoardTitle.trim(),
        description: newBoardDescription.trim(),
        seed: true,
      });
      if (res.ok) {
        const newBoard = await res.json();
        await fetchBoards();
        onBoardChange(newBoard.id);
        setShowCreateModal(false);
        setNewBoardTitle("");
        setNewBoardDescription("");
      }
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <>
      <div className="relative">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="flex items-center gap-2 rounded-xl border border-[var(--stroke)] bg-gradient-to-br from-white to-[var(--surface)] px-4 py-2 text-sm font-semibold text-[var(--navy-dark)] shadow-[var(--elevation-1)] transition hover:shadow-[var(--elevation-2)]"
        >
          <Icon name="dashboard" size={18} />
          <span className="max-w-[200px] truncate">
            {currentBoard?.title || "Select Board"}
          </span>
          <Icon name="chevron_down" size={16} className={isOpen ? "rotate-180" : ""} />
        </button>

        {isOpen && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
            <div className="absolute right-0 top-full z-50 mt-2 w-[320px] overflow-hidden rounded-2xl border border-[var(--stroke)] bg-white shadow-[var(--elevation-3)]">
              <div className="max-h-[400px] overflow-y-auto">
                {boards.length === 0 && (
                  <div className="p-4 text-center text-sm text-[var(--gray-text)]">
                    No boards yet
                  </div>
                )}
                {boards.map((board) => (
                  <button
                    key={board.id}
                    onClick={() => {
                      onBoardChange(board.id);
                      setIsOpen(false);
                    }}
                    className={`w-full border-b border-[var(--stroke)] p-4 text-left transition hover:bg-[var(--surface)] ${
                      board.id === currentBoardId ? "bg-[var(--surface)]" : ""
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-[var(--navy-dark)] truncate">
                          {board.title}
                        </div>
                        {board.description && (
                          <div className="mt-1 text-xs text-[var(--gray-text)] line-clamp-2">
                            {board.description}
                          </div>
                        )}
                        <div className="mt-2 flex gap-3 text-xs text-[var(--gray-text)]">
                          <span>{board.column_count} columns</span>
                          <span>{board.card_count} cards</span>
                        </div>
                      </div>
                      {board.id === currentBoardId && (
                        <Icon name="check" size={16} className="text-[var(--primary-blue)]" />
                      )}
                    </div>
                  </button>
                ))}
              </div>
              <div className="border-t border-[var(--stroke)] p-3">
                <Button
                  variant="text"
                  color="primary"
                  size="small"
                  startIcon="add"
                  onClick={() => {
                    setShowCreateModal(true);
                    setIsOpen(false);
                  }}
                  className="w-full"
                >
                  Create New Board
                </Button>
              </div>
            </div>
          </>
        )}
      </div>

      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 backdrop-blur-sm">
          <div className="mx-4 w-full max-w-md overflow-hidden rounded-3xl border border-[var(--stroke)] bg-white shadow-[var(--elevation-4)]">
            <div className="border-b border-[var(--stroke)] p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-semibold text-[var(--navy-dark)]">
                  Create New Board
                </h2>
                <button
                  onClick={() => {
                    setShowCreateModal(false);
                    setNewBoardTitle("");
                    setNewBoardDescription("");
                  }}
                  className="rounded-lg p-1 hover:bg-[var(--surface)]"
                >
                  <Icon name="close" size={20} />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="mb-2 block text-sm font-semibold text-[var(--navy-dark)]">
                  Board Title
                </label>
                <Input
                  value={newBoardTitle}
                  onChange={(e) => setNewBoardTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && newBoardTitle.trim()) {
                      handleCreateBoard();
                    }
                  }}
                  placeholder="e.g., Q1 Product Roadmap"
                  autoFocus
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-[var(--navy-dark)]">
                  Description (optional)
                </label>
                <Input
                  value={newBoardDescription}
                  onChange={(e) => setNewBoardDescription(e.target.value)}
                  placeholder="What is this board for?"
                />
              </div>

              <div className="rounded-xl bg-[var(--surface)] p-4">
                <div className="flex items-start gap-2">
                  <Icon name="info" size={16} className="mt-0.5 text-[var(--primary-blue)]" />
                  <p className="text-xs text-[var(--gray-text)]">
                    Your new board will include default columns (Backlog, Discovery, In
                    Progress, Review, Done) with sample cards to help you get started.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex gap-3 border-t border-[var(--stroke)] p-6">
              <Button
                variant="outlined"
                color="neutral"
                size="medium"
                onClick={() => {
                  setShowCreateModal(false);
                  setNewBoardTitle("");
                  setNewBoardDescription("");
                }}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                variant="filled"
                color="primary"
                size="medium"
                onClick={handleCreateBoard}
                disabled={!newBoardTitle.trim() || isCreating}
                className="flex-1"
              >
                {isCreating ? "Creating..." : "Create Board"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
