"use client";

import { useState } from "react";
import { apiPost } from "@/lib/api";
import { Button } from "@/design-system";
import type { Column } from "@/lib/kanban";

interface BulkActionsProps {
  selectedCards: Set<string>;
  columns: Column[];
  boardId: number | null;
  onClearSelection: () => void;
  onRefresh: () => void;
}

export const BulkActions = ({
  selectedCards,
  columns,
  boardId,
  onClearSelection,
  onRefresh,
}: BulkActionsProps) => {
  const [activeMenu, setActiveMenu] = useState<"priority" | "move" | null>(null);
  const [processing, setProcessing] = useState(false);

  if (selectedCards.size === 0) return null;

  const handleBulkUpdate = async (updates: any) => {
    if (!boardId) return;

    setProcessing(true);
    try {
      const res = await apiPost(`/api/boards/${boardId}/bulk/update`, {
        card_ids: Array.from(selectedCards).map(Number),
        ...updates,
      });
      if (res.ok) {
        onClearSelection();
        onRefresh();
      }
    } finally {
      setProcessing(false);
    }
  };

  const handleBulkMove = async (columnId: string) => {
    if (!boardId) return;

    setProcessing(true);
    try {
      const res = await apiPost(`/api/boards/${boardId}/bulk/move`, {
        card_ids: Array.from(selectedCards).map(Number),
        target_column_id: Number(columnId),
      });
      if (res.ok) {
        onClearSelection();
        onRefresh();
        setActiveMenu(null);
      }
    } finally {
      setProcessing(false);
    }
  };

  const handleBulkDelete = async () => {
    if (!boardId || !confirm(`Delete ${selectedCards.size} cards?`)) return;

    setProcessing(true);
    try {
      const res = await apiPost(`/api/boards/${boardId}/bulk/delete`, {
        card_ids: Array.from(selectedCards).map(Number),
      });
      if (res.ok) {
        onClearSelection();
        onRefresh();
      }
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="fixed bottom-8 left-1/2 z-40 -translate-x-1/2">
      <div className="flex items-center gap-3 rounded-2xl border border-[var(--stroke)] bg-white px-6 py-4 shadow-[var(--elevation-5)]">
        <span className="text-sm font-semibold text-[var(--navy-dark)]">
          {selectedCards.size} selected
        </span>

        <div className="h-6 w-px bg-[var(--stroke)]" />

        <div className="relative">
          <Button
            variant="outlined"
            color="primary"
            size="small"
            onClick={() => setActiveMenu(activeMenu === "priority" ? null : "priority")}
            disabled={processing}
          >
            Set Priority
          </Button>
          {activeMenu === "priority" && (
            <>
              <div className="fixed inset-0" onClick={() => setActiveMenu(null)} />
              <div className="absolute bottom-full left-0 mb-2 overflow-hidden rounded-xl border border-[var(--stroke)] bg-white shadow-[var(--elevation-4)]">
                {["urgent", "high", "medium", "low"].map((priority) => (
                  <button
                    key={priority}
                    onClick={() => {
                      handleBulkUpdate({ priority });
                      setActiveMenu(null);
                    }}
                    className="block w-full px-4 py-2 text-left text-sm capitalize hover:bg-[var(--surface)]"
                  >
                    {priority}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="relative">
          <Button
            variant="outlined"
            color="primary"
            size="small"
            onClick={() => setActiveMenu(activeMenu === "move" ? null : "move")}
            disabled={processing}
          >
            Move To
          </Button>
          {activeMenu === "move" && (
            <>
              <div className="fixed inset-0" onClick={() => setActiveMenu(null)} />
              <div className="absolute bottom-full left-0 mb-2 max-h-64 overflow-y-auto rounded-xl border border-[var(--stroke)] bg-white shadow-[var(--elevation-4)]">
                {columns.map((column) => (
                  <button
                    key={column.id}
                    onClick={() => handleBulkMove(column.id)}
                    className="block w-full px-4 py-2 text-left text-sm hover:bg-[var(--surface)]"
                  >
                    {column.title}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        <Button
          variant="outlined"
          color="neutral"
          size="small"
          onClick={handleBulkDelete}
          disabled={processing}
        >
          Delete
        </Button>

        <div className="h-6 w-px bg-[var(--stroke)]" />

        <button
          onClick={onClearSelection}
          className="text-sm text-[var(--gray-text)] hover:text-[var(--navy-dark)]"
        >
          Clear
        </button>
      </div>
    </div>
  );
};
