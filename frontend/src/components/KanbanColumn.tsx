import { useState } from "react";
import clsx from "clsx";
import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import type { Card, Column } from "@/lib/kanban";
import { KanbanCard } from "@/components/KanbanCard";
import { NewCardForm } from "@/components/NewCardForm";
import { IconButton } from "@/design-system";

type KanbanColumnProps = {
  column: Column;
  cards: Card[];
  onRename: (columnId: string, title: string) => void;
  onAddCard: (columnId: string, title: string, details: string) => void;
  onDeleteCard: (columnId: string, cardId: string) => void;
  onClickCard: (cardId: string) => void;
  onDeleteColumn: (columnId: string) => void;
  selectedCards?: Set<string>;
  selectionMode?: boolean;
};

export const KanbanColumn = ({
  column,
  cards,
  onRename,
  onAddCard,
  onDeleteCard,
  onClickCard,
  onDeleteColumn,
  selectedCards = new Set(),
  selectionMode = false,
}: KanbanColumnProps) => {
  const { setNodeRef, isOver } = useDroppable({ id: column.id });
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [localTitle, setLocalTitle] = useState(column.title);
  const [prevColumnTitle, setPrevColumnTitle] = useState(column.title);

  // Sync local title when prop changes externally (e.g., board refresh)
  if (column.title !== prevColumnTitle) {
    setPrevColumnTitle(column.title);
    setLocalTitle(column.title);
  }

  const handleDeleteColumn = () => {
    if (cards.length > 0 && !confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    onDeleteColumn(column.id);
    setConfirmDelete(false);
  };

  return (
    <section
      ref={setNodeRef}
      className={clsx(
        "flex min-h-[520px] flex-col rounded-3xl border p-5 shadow-[var(--elevation-2)] transition-all duration-200",
        isOver
          ? "border-[var(--accent-yellow)] bg-[var(--accent-yellow)]/5 shadow-[var(--elevation-3)]"
          : "border-[var(--stroke)] bg-[var(--surface-strong)]"
      )}
      data-testid={`column-${column.id}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-3">
            <div className="h-1.5 w-12 rounded-full bg-[var(--accent-yellow)]" />
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--gray-text)]">
              {cards.length} {cards.length === 1 ? 'card' : 'cards'}
            </span>
          </div>
          <input
            value={localTitle}
            onChange={(e) => setLocalTitle(e.target.value)}
            onBlur={() => {
              if (localTitle.trim() !== column.title) {
                onRename(column.id, localTitle.trim() || column.title);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                (e.target as HTMLInputElement).blur();
              }
            }}
            className="mt-3 w-full bg-transparent font-display text-lg font-semibold text-[var(--navy-dark)] outline-none"
            aria-label="Column title"
          />
        </div>
        <IconButton
          icon="delete"
          size="small"
          variant={confirmDelete ? "danger" : "default"}
          onClick={handleDeleteColumn}
          onBlur={() => setConfirmDelete(false)}
          aria-label={confirmDelete ? `Confirm delete ${column.title}` : `Delete column ${column.title}`}
          className={clsx(confirmDelete && "ring-2 ring-red-200")}
        />
      </div>
      <div className="mt-5 flex flex-1 flex-col gap-3">
        <SortableContext items={column.cardIds} strategy={verticalListSortingStrategy}>
          {cards.map((card) => (
            <div
              key={card.id}
              className={clsx(
                selectionMode && selectedCards.has(card.id) && "ring-2 ring-[var(--primary-blue)] ring-offset-2"
              )}
            >
              <KanbanCard
                card={card}
                onDelete={(cardId) => onDeleteCard(column.id, cardId)}
                onClick={onClickCard}
              />
            </div>
          ))}
        </SortableContext>
        {cards.length === 0 && (
          <div className="flex flex-1 items-center justify-center rounded-2xl border border-dashed border-[var(--stroke)] px-4 py-8 text-center text-xs font-semibold uppercase tracking-[0.2em] text-[var(--gray-text)]">
            Drop a card here
          </div>
        )}
      </div>
      <NewCardForm
        onAdd={(title, details) => onAddCard(column.id, title, details)}
      />
    </section>
  );
};
