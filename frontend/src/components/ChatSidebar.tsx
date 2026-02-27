"use client";

import { useEffect, useRef, useState } from "react";
import { apiGet, apiPost } from "@/lib/api";
import { IconButton, Icon } from "@/design-system";

type Message = {
  role: "user" | "assistant";
  content: string;
};

type ChatSidebarProps = {
  open: boolean;
  onClose: () => void;
  onBoardUpdated: () => void;
  boardId: number | null;
};

export const ChatSidebar = ({ open, onClose, onBoardUpdated, boardId }: ChatSidebarProps) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Load chat history when sidebar opens
  useEffect(() => {
    if (open && !historyLoaded && boardId) {
      const url = `/api/ai/history?board_id=${boardId}`;
      apiGet(url)
        .then(async (res) => {
          if (res.ok) {
            const data = await res.json();
            setMessages(data.messages || []);
          }
        })
        .catch(() => {
          // Ignore load failure
        })
        .finally(() => {
          setHistoryLoaded(true);
        });
    }
  }, [open, historyLoaded, boardId]);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Focus input when sidebar opens
  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 200);
    }
  }, [open]);

  const handleSend = async () => {
    const text = input.trim();
    if (!text || loading || !boardId) return;

    const userMessage: Message = { role: "user", content: text };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setLoading(true);

    try {
      const res = await apiPost("/api/ai/chat", {
        message: text,
        board_id: boardId,
      });
      if (res.ok) {
        const data = await res.json();
        const assistantMessage: Message = {
          role: "assistant",
          content: data.message,
        };
        setMessages((prev) => [...prev, assistantMessage]);

        // If AI made board updates, refresh the board
        if (data.kanban_updates) {
          onBoardUpdated();
        }
      } else {
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: "Sorry, something went wrong. Please try again." },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: "Connection error. Please try again." },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div
      className={`fixed right-0 top-0 z-50 flex h-full w-[420px] flex-col border-l border-[var(--stroke)] bg-white shadow-[var(--elevation-5)] transition-transform duration-300 ${
        open ? "translate-x-0" : "translate-x-full"
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[var(--stroke)] px-6 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--primary-blue)]">
            <Icon name="chat" size={20} className="text-white" />
          </div>
          <div>
            <h2 className="font-display text-base font-semibold text-[var(--navy-dark)]">
              AI Assistant
            </h2>
            <p className="text-xs text-[var(--gray-text)]">
              Ask questions or update your board
            </p>
          </div>
        </div>
        <IconButton
          icon="close"
          size="medium"
          onClick={onClose}
          aria-label="Close chat"
        />
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-6 py-5">
        {messages.length === 0 && !loading && (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--primary-blue)]/10">
              <Icon name="chat" size={28} className="text-[var(--primary-blue)]" />
            </div>
            <p className="mt-4 font-semibold text-[var(--navy-dark)]">
              Start a conversation
            </p>
            <p className="mt-1 text-sm text-[var(--gray-text)]">
              Ask about your board or request changes
            </p>
          </div>
        )}

        {messages.map((msg, i) => (
          <div
            key={i}
            className={`mb-4 flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                msg.role === "user"
                  ? "rounded-br-md bg-[var(--primary-blue)] text-white shadow-[var(--elevation-1)]"
                  : "rounded-bl-md border border-[var(--stroke)] bg-[var(--surface)] text-[var(--navy-dark)]"
              }`}
            >
              {msg.content}
            </div>
          </div>
        ))}

        {loading && (
          <div className="mb-4 flex justify-start">
            <div className="rounded-2xl rounded-bl-md border border-[var(--stroke)] bg-[var(--surface)] px-4 py-3">
              <div className="flex gap-1.5">
                <span className="h-2 w-2 animate-bounce rounded-full bg-[var(--gray-text)]" style={{ animationDelay: "0ms" }} />
                <span className="h-2 w-2 animate-bounce rounded-full bg-[var(--gray-text)]" style={{ animationDelay: "150ms" }} />
                <span className="h-2 w-2 animate-bounce rounded-full bg-[var(--gray-text)]" style={{ animationDelay: "300ms" }} />
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="border-t border-[var(--stroke)] px-6 py-5">
        <div className="flex items-center gap-3 rounded-2xl border border-[var(--stroke)] bg-[var(--surface)] px-4 py-3 transition-all duration-200 focus-within:border-[var(--primary-blue)] focus-within:ring-2 focus-within:ring-[var(--primary-blue)]/20">
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask the AI anything..."
            disabled={loading}
            className="flex-1 bg-transparent text-sm text-[var(--navy-dark)] outline-none placeholder:text-[var(--gray-text)]"
          />
          <IconButton
            icon="send"
            size="small"
            onClick={handleSend}
            disabled={loading || !input.trim()}
            aria-label="Send message"
            className="shrink-0 bg-[var(--primary-blue)] text-white hover:bg-[var(--primary-blue)]/90 disabled:opacity-40"
          />
        </div>
      </div>
    </div>
  );
};
