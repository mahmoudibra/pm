"use client";

import { useState, useEffect } from "react";
import { Icon, IconButton } from "@/design-system";

interface MobileMenuProps {
  username: string;
  onOpenChat: () => void;
  onOpenActivity: () => void;
  onLogout: () => void;
}

export const MobileMenu = ({ username, onOpenChat, onOpenActivity, onLogout }: MobileMenuProps) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="rounded-lg border border-[var(--stroke)] p-2 sm:hidden"
        aria-label="Open menu"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <line x1="3" y1="12" x2="21" y2="12" />
          <line x1="3" y1="6" x2="21" y2="6" />
          <line x1="3" y1="18" x2="21" y2="18" />
        </svg>
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40 bg-black/20" onClick={() => setIsOpen(false)} />
          <div className="fixed right-4 top-16 z-50 w-64 overflow-hidden rounded-2xl border border-[var(--stroke)] bg-white shadow-[var(--elevation-4)]">
            <div className="border-b border-[var(--stroke)] p-4">
              <p className="text-sm font-semibold text-[var(--navy-dark)]">{username}</p>
            </div>
            <div className="p-2">
              <button
                onClick={() => {
                  onOpenChat();
                  setIsOpen(false);
                }}
                className="flex w-full items-center gap-3 rounded-lg p-3 text-left hover:bg-[var(--surface)]"
              >
                <Icon name="chat" size={18} />
                <span className="text-sm font-medium">AI Chat</span>
              </button>
              <button
                onClick={() => {
                  onOpenActivity();
                  setIsOpen(false);
                }}
                className="flex w-full items-center gap-3 rounded-lg p-3 text-left hover:bg-[var(--surface)]"
              >
                <Icon name="dashboard" size={18} />
                <span className="text-sm font-medium">Activity</span>
              </button>
              <button
                onClick={() => {
                  onLogout();
                  setIsOpen(false);
                }}
                className="flex w-full items-center gap-3 rounded-lg p-3 text-left text-red-600 hover:bg-red-50"
              >
                <Icon name="close" size={18} />
                <span className="text-sm font-medium">Logout</span>
              </button>
            </div>
          </div>
        </>
      )}
    </>
  );
};
