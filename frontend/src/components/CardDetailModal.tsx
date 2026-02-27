"use client";

import { useEffect, useRef, useState } from "react";
import type { Card } from "@/lib/kanban";
import { IconButton, Textarea } from "@/design-system";

type CardDetailModalProps = {
  card: Card;
  onSave: (cardId: string, title: string, details: string) => void;
  onClose: () => void;
};

export const CardDetailModal = ({ card, onSave, onClose }: CardDetailModalProps) => {
  const [title, setTitle] = useState(card.title);
  const [details, setDetails] = useState(card.details);
  const backdropRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const titleValueRef = useRef(title);
  const detailsValueRef = useRef(details);

  useEffect(() => {
    titleValueRef.current = title;
    detailsValueRef.current = details;
  });

  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  // Close on Escape -- uses refs to avoid re-registering on every keystroke
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        const trimmedTitle = titleValueRef.current.trim();
        if (trimmedTitle !== card.title || detailsValueRef.current !== card.details) {
          onSave(card.id, trimmedTitle || card.title, detailsValueRef.current);
        }
        onClose();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose, onSave, card.id, card.title, card.details]);

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === backdropRef.current) {
      saveAndClose();
    }
  };

  const saveAndClose = () => {
    if (title.trim() !== card.title || details !== card.details) {
      onSave(card.id, title.trim() || card.title, details);
    }
    onClose();
  };

  const handleTitleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      (e.target as HTMLInputElement).blur();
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
                onSave(card.id, title.trim() || card.title, details);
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

        <div className="mt-6">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--gray-text)]">
            Details
          </p>
          <Textarea
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            onBlur={() => {
              if (details !== card.details) {
                onSave(card.id, title.trim() || card.title, details);
              }
            }}
            placeholder="Add details..."
            rows={8}
            className="mt-3"
          />
        </div>
      </div>
    </div>
  );
};
