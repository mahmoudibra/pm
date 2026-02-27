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

const getPriorityConfig = (priority: string) => {
  switch (priority) {
    case "urgent":
      return { color: "bg-red-100 text-red-800 border-red-200", label: "Urgent" };
    case "high":
      return { color: "bg-orange-100 text-orange-800 border-orange-200", label: "High" };
    case "medium":
      return { color: "bg-blue-100 text-blue-800 border-blue-200", label: "Medium" };
    case "low":
      return { color: "bg-gray-100 text-gray-800 border-gray-200", label: "Low" };
    default:
      return { color: "bg-gray-100 text-gray-800 border-gray-200", label: "Medium" };
  }
};

const getDueDateStatus = (dueDate: string | null | undefined) => {
  if (!dueDate) return null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(dueDate);
  due.setHours(0, 0, 0, 0);

  const diffTime = due.getTime() - today.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return { status: "overdue", color: "text-red-600", label: "Overdue" };
  } else if (diffDays === 0) {
    return { status: "today", color: "text-orange-600", label: "Due today" };
  } else if (diffDays <= 3) {
    return { status: "soon", color: "text-yellow-600", label: "Due soon" };
  }
  return { status: "upcoming", color: "text-gray-600", label: "Upcoming" };
};

const formatDueDate = (dueDate: string | null | undefined) => {
  if (!dueDate) return null;

  const date = new Date(dueDate);
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  today.setHours(0, 0, 0, 0);
  tomorrow.setHours(0, 0, 0, 0);
  date.setHours(0, 0, 0, 0);

  if (date.getTime() === today.getTime()) return "Today";
  if (date.getTime() === tomorrow.getTime()) return "Tomorrow";

  const month = date.toLocaleDateString('en-US', { month: 'short' });
  const day = date.getDate();
  return `${month} ${day}`;
};

export const KanbanCard = ({ card, onDelete, onClick }: KanbanCardProps) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: card.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const priorityConfig = getPriorityConfig(card.priority || "medium");
  const dueDateStatus = getDueDateStatus(card.due_date);
  const formattedDueDate = formatDueDate(card.due_date);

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
          {/* Priority Badge */}
          {card.priority && card.priority !== "medium" && (
            <div className={clsx(
              "mb-2 inline-block rounded-md border px-2 py-0.5 text-xs font-semibold",
              priorityConfig.color
            )}>
              {priorityConfig.label}
            </div>
          )}

          <h4 className="font-display text-base font-semibold text-[var(--navy-dark)]">
            {card.title}
          </h4>

          {card.details && (
            <p className="mt-2 line-clamp-2 text-sm leading-6 text-[var(--gray-text)]">
              {card.details}
            </p>
          )}

          {/* Metadata Footer */}
          {(card.due_date || card.assigned_user || (card.tags && card.tags.length > 0)) && (
            <div className="mt-3 space-y-2">
              {/* Due Date and Assigned User */}
              {(card.due_date || card.assigned_user) && (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {/* Due Date */}
                  {card.due_date && dueDateStatus && (
                    <div className={clsx(
                      "flex items-center gap-1 rounded-md bg-gray-50 px-2 py-1",
                      dueDateStatus.color
                    )}>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                        <line x1="16" y1="2" x2="16" y2="6" />
                        <line x1="8" y1="2" x2="8" y2="6" />
                        <line x1="3" y1="10" x2="21" y2="10" />
                      </svg>
                      <span className="font-medium">{formattedDueDate}</span>
                    </div>
                  )}

                  {/* Assigned User */}
                  {card.assigned_user && (
                    <div className="flex items-center gap-1 rounded-md bg-blue-50 px-2 py-1 text-blue-700">
                      <div className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-200 text-xs font-semibold text-blue-800">
                        {card.assigned_user.username.charAt(0).toUpperCase()}
                      </div>
                      <span className="font-medium">{card.assigned_user.username}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Tags */}
              {card.tags && card.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {card.tags.map((tag) => (
                    <span
                      key={tag.id}
                      className="rounded-md px-2 py-0.5 text-xs font-semibold text-white"
                      style={{ backgroundColor: tag.color }}
                    >
                      {tag.name}
                    </span>
                  ))}
                </div>
              )}
            </div>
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
