import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import clsx from "clsx";
import type { Card } from "@/lib/kanban";
import { IconButton, Icon } from "@/design-system";

type KanbanCardProps = {
  card: Card;
  onDelete: (cardId: string) => void;
  onClick: (cardId: string) => void;
};

export const KanbanCard = ({ card, onDelete, onClick }: KanbanCardProps) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: card.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <article
      ref={setNodeRef}
      style={style}
      className={clsx(
        "group cursor-pointer rounded-2xl border border-transparent bg-white shadow-[var(--elevation-3)]",
        "transition-all duration-150",
        "hover:shadow-[var(--elevation-4)]",
        isDragging && "opacity-60 shadow-[var(--elevation-5)]"
      )}
      {...attributes}
      {...listeners}
      onPointerUp={(e) => {
        // Only open modal if this was a click, not a drag
        if (!isDragging && Math.abs(e.movementX) < 5 && Math.abs(e.movementY) < 5) {
          onClick(card.id);
        }
      }}
      data-testid={`card-${card.id}`}
    >
      <div className="flex items-start gap-2 p-4">
        <div className="mt-0.5 opacity-0 transition-opacity group-hover:opacity-100">
          <Icon name="drag-indicator" size={16} className="text-[var(--gray-text)]" />
        </div>
        <div className="min-w-0 flex-1">
          <h4 className="font-display text-base font-semibold text-[var(--navy-dark)]">
            {card.title}
          </h4>
          {card.details && (
            <p className="mt-2 line-clamp-2 text-sm leading-6 text-[var(--gray-text)]">
              {card.details}
            </p>
          )}
        </div>
        <div className="opacity-0 transition-opacity group-hover:opacity-100">
          <IconButton
            icon="delete"
            size="small"
            variant="danger"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(card.id);
            }}
            onPointerDown={(e) => e.stopPropagation()}
            aria-label={`Delete ${card.title}`}
          />
        </div>
      </div>
    </article>
  );
};
