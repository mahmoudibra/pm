"use client";

import { useEffect } from "react";

interface KeyboardShortcut {
  key: string;
  ctrl?: boolean;
  meta?: boolean;
  shift?: boolean;
  alt?: boolean;
  action: () => void;
  description: string;
}

export const useKeyboardShortcuts = (shortcuts: KeyboardShortcut[]) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      for (const shortcut of shortcuts) {
        const ctrlMatch = shortcut.ctrl ? (e.ctrlKey || e.metaKey) : !e.ctrlKey && !e.metaKey;
        const shiftMatch = shortcut.shift ? e.shiftKey : !e.shiftKey;
        const altMatch = shortcut.alt ? e.altKey : !e.altKey;
        const keyMatch = e.key.toLowerCase() === shortcut.key.toLowerCase();

        if (ctrlMatch && shiftMatch && altMatch && keyMatch) {
          e.preventDefault();
          shortcut.action();
          break;
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [shortcuts]);
};

interface ShortcutHelpProps {
  open: boolean;
  onClose: () => void;
}

export const ShortcutHelp = ({ open, onClose }: ShortcutHelpProps) => {
  useEffect(() => {
    if (open) {
      const handleEscape = (e: KeyboardEvent) => {
        if (e.key === "Escape") onClose();
      };
      window.addEventListener("keydown", handleEscape);
      return () => window.removeEventListener("keydown", handleEscape);
    }
  }, [open, onClose]);

  if (!open) return null;

  const shortcuts = [
    { keys: ["⌘/Ctrl", "K"], description: "Open search" },
    { keys: ["⌘/Ctrl", "N"], description: "Create new card in first column" },
    { keys: ["⌘/Ctrl", "B"], description: "Open board selector" },
    { keys: ["⌘/Ctrl", "/"], description: "Open AI chat" },
    { keys: ["⌘/Ctrl", "E"], description: "Open activity feed" },
    { keys: ["?"], description: "Show keyboard shortcuts" },
    { keys: ["Esc"], description: "Close dialogs/modals" },
    { keys: ["Enter"], description: "Submit forms" },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={onClose}>
      <div
        className="mx-4 w-full max-w-lg rounded-3xl border border-[var(--stroke)] bg-white p-8 shadow-[var(--elevation-5)]"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="mb-6 font-display text-2xl font-semibold text-[var(--navy-dark)]">
          Keyboard Shortcuts
        </h2>

        <div className="space-y-3">
          {shortcuts.map((shortcut, index) => (
            <div key={index} className="flex items-center justify-between rounded-xl bg-[var(--surface)] p-3">
              <span className="text-sm text-[var(--navy-dark)]">{shortcut.description}</span>
              <div className="flex gap-1">
                {shortcut.keys.map((key, i) => (
                  <kbd
                    key={i}
                    className="rounded-lg border border-[var(--stroke)] bg-white px-2 py-1 font-mono text-xs font-semibold text-[var(--gray-text)] shadow-sm"
                  >
                    {key}
                  </kbd>
                ))}
              </div>
            </div>
          ))}
        </div>

        <p className="mt-6 text-center text-xs text-[var(--gray-text)]">
          Press ? to toggle this dialog
        </p>
      </div>
    </div>
  );
};
