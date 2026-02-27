"use client";

import { useEffect, useRef, useState } from "react";
import type { Card } from "@/lib/kanban";
import { IconButton, Textarea, Input } from "@/design-system";
import { Comments } from "@/components/Comments";
import { TagManager } from "@/components/TagManager";

type CardDetailModalProps = {
  card: Card;
  boardId: number | null;
  onSave: (cardId: string, title: string, details: string, priority?: string, due_date?: string | null) => void;
  onClose: () => void;
  onRefresh: () => void;
};

export const CardDetailModal = ({ card, boardId, onSave, onClose, onRefresh }: CardDetailModalProps) => {
  const [title, setTitle] = useState(card.title);
  const [details, setDetails] = useState(card.details);
  const [priority, setPriority] = useState(card.priority || "medium");
  const [dueDate, setDueDate] = useState(card.due_date || "");
  const backdropRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const titleValueRef = useRef(title);
  const detailsValueRef = useRef(details);
  const priorityValueRef = useRef(priority);
  const dueDateValueRef = useRef(dueDate);

  useEffect(() => {
    titleValueRef.current = title;
    detailsValueRef.current = details;
    priorityValueRef.current = priority;
    dueDateValueRef.current = dueDate;
  });

  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  // Close on Escape -- uses refs to avoid re-registering on every keystroke
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        const trimmedTitle = titleValueRef.current.trim();
        if (
          trimmedTitle !== card.title ||
          detailsValueRef.current !== card.details ||
          priorityValueRef.current !== (card.priority || "medium") ||
          dueDateValueRef.current !== (card.due_date || "")
        ) {
          onSave(
            card.id,
            trimmedTitle || card.title,
            detailsValueRef.current,
            priorityValueRef.current,
            dueDateValueRef.current || null
          );
        }
        onClose();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose, onSave, card.id, card.title, card.details, card.priority, card.due_date]);

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === backdropRef.current) {
      saveAndClose();
    }
  };

  const saveAndClose = () => {
    if (
      title.trim() !== card.title ||
      details !== card.details ||
      priority !== (card.priority || "medium") ||
      dueDate !== (card.due_date || "")
    ) {
      onSave(card.id, title.trim() || card.title, details, priority, dueDate || null);
    }
    onClose();
  };

  const handleTitleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      (e.target as HTMLInputElement).blur();
    }
  };

  const getPriorityColor = (p: string) => {
    switch (p) {
      case "urgent":
        return "bg-red-100 text-red-800 border-red-300 hover:bg-red-200";
      case "high":
        return "bg-orange-100 text-orange-800 border-orange-300 hover:bg-orange-200";
      case "medium":
        return "bg-blue-100 text-blue-800 border-blue-300 hover:bg-blue-200";
      case "low":
        return "bg-gray-100 text-gray-800 border-gray-300 hover:bg-gray-200";
      default:
        return "bg-gray-100 text-gray-800 border-gray-300 hover:bg-gray-200";
    }
  };

  return (
    <div
      ref={backdropRef}
      onClick={handleBackdropClick}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg rounded-3xl border border-[var(--stroke)] bg-white p-8 shadow-[var(--elevation-5)]">
        <div className="flex items-start justify-between gap-4">
          <input
            ref={titleRef}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => {
              if (title.trim() !== card.title) {
                onSave(card.id, title.trim() || card.title, details, priority, dueDate || null);
              }
            }}
            onKeyDown={handleTitleKeyDown}
            className="flex-1 bg-transparent font-display text-2xl font-semibold text-[var(--navy-dark)] outline-none"
            placeholder="Card title"
          />
          <IconButton
            icon="close"
            size="medium"
            onClick={saveAndClose}
            aria-label="Close"
          />
        </div>

        {/* Priority Selector */}
        <div className="mt-6">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--gray-text)]">
            Priority
          </p>
          <div className="flex gap-2">
            {["low", "medium", "high", "urgent"].map((p) => (
              <button
                key={p}
                onClick={() => {
                  setPriority(p);
                  onSave(card.id, title.trim() || card.title, details, p, dueDate || null);
                }}
                className={`rounded-lg border px-3 py-1.5 text-sm font-semibold capitalize transition ${
                  priority === p
                    ? getPriorityColor(p)
                    : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {/* Due Date */}
        <div className="mt-6">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--gray-text)]">
            Due Date
          </p>
          <div className="flex gap-2">
            <Input
              type="date"
              value={dueDate}
              onChange={(e) => {
                setDueDate(e.target.value);
                onSave(card.id, title.trim() || card.title, details, priority, e.target.value || null);
              }}
              size="small"
              className="flex-1"
            />
            {dueDate && (
              <button
                onClick={() => {
                  setDueDate("");
                  onSave(card.id, title.trim() || card.title, details, priority, null);
                }}
                className="rounded-lg border border-gray-200 px-3 text-sm text-gray-600 hover:bg-gray-50"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Details */}
        <div className="mt-6">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--gray-text)]">
            Details
          </p>
          <Textarea
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            onBlur={() => {
              if (details !== card.details) {
                onSave(card.id, title.trim() || card.title, details, priority, dueDate || null);
              }
            }}
            placeholder="Add details..."
            rows={6}
            className="mt-3"
          />
        </div>

        {/* Tags */}
        <div className="mt-6">
          <TagManager
            boardId={boardId}
            cardId={card.id}
            cardTags={card.tags || []}
            onTagsChanged={onRefresh}
          />
        </div>

        {/* Comments */}
        <div className="mt-6">
          <Comments cardId={card.id} />
        </div>
      </div>
    </div>
  );
};
