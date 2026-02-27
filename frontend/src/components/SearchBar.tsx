"use client";

import { useState, forwardRef } from "react";
import { apiGet } from "@/lib/api";
import { Input, Icon, IconButton } from "@/design-system";
import { useDebounce } from "@/hooks/useDebounce";

interface SearchResult {
  id: number;
  title: string;
  details: string;
  priority: string;
  due_date: string | null;
  column_title: string;
  assigned_user?: {
    id: number;
    username: string;
  };
  tags: Array<{
    id: number;
    name: string;
    color: string;
  }>;
}

interface SearchBarProps {
  boardId: number | null;
  onCardClick: (cardId: string) => void;
}

export const SearchBar = ({ boardId, onCardClick }: SearchBarProps) => {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [showResults, setShowResults] = useState(false);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({
    priority: null as string | null,
    isOverdue: false,
  });

  const performSearch = async (searchQuery: string) => {
    if (!boardId || searchQuery.trim().length < 2) {
      setResults([]);
      setShowResults(false);
      return;
    }

    setLoading(true);
    setShowResults(true);

    try {
      let url = `/api/boards/${boardId}/search?q=${encodeURIComponent(searchQuery)}`;
      if (filters.priority) url += `&priority=${filters.priority}`;
      if (filters.isOverdue) url += `&is_overdue=true`;

      const res = await apiGet(url);
      if (res.ok) {
        const data = await res.json();
        setResults(data.cards || []);
      }
    } finally {
      setLoading(false);
    }
  };

  // Debounced search to avoid excessive API calls
  const debouncedSearch = useDebounce(performSearch, 300);

  const handleSearch = (searchQuery: string) => {
    setQuery(searchQuery);
    debouncedSearch(searchQuery);
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "urgent": return "text-red-600";
      case "high": return "text-orange-600";
      case "medium": return "text-blue-600";
      case "low": return "text-gray-600";
      default: return "text-gray-600";
    }
  };

  return (
    <div className="relative">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2">
            <Icon name="search" size={16} className="text-[var(--gray-text)]" />
          </div>
          <Input
            value={query}
            onChange={(e) => handleSearch(e.target.value)}
            onFocus={() => {
              if (results.length > 0) setShowResults(true);
            }}
            placeholder="Search cards..."
            size="small"
            className="pl-9"
          />
        </div>

        {/* Filter Buttons */}
        <div className="flex gap-1">
          <button
            onClick={() => {
              const newPriority = filters.priority === "high" ? null : "high";
              setFilters({ ...filters, priority: newPriority });
              if (query) performSearch(query);
            }}
            className={`rounded-lg px-2 py-1 text-xs font-semibold transition ${
              filters.priority === "high"
                ? "bg-orange-100 text-orange-800"
                : "border border-[var(--stroke)] text-[var(--gray-text)] hover:bg-[var(--surface)]"
            }`}
          >
            High Priority
          </button>
          <button
            onClick={() => {
              const newOverdue = !filters.isOverdue;
              setFilters({ ...filters, isOverdue: newOverdue });
              if (query) performSearch(query);
            }}
            className={`rounded-lg px-2 py-1 text-xs font-semibold transition ${
              filters.isOverdue
                ? "bg-red-100 text-red-800"
                : "border border-[var(--stroke)] text-[var(--gray-text)] hover:bg-[var(--surface)]"
            }`}
          >
            Overdue
          </button>
        </div>
      </div>

      {/* Search Results */}
      {showResults && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setShowResults(false)} />
          <div className="absolute right-0 top-full z-50 mt-2 w-full max-w-2xl overflow-hidden rounded-2xl border border-[var(--stroke)] bg-white shadow-[var(--elevation-4)]">
            <div className="max-h-[500px] overflow-y-auto">
              {loading ? (
                <div className="p-4 text-center text-sm text-[var(--gray-text)]">
                  Searching...
                </div>
              ) : results.length === 0 ? (
                <div className="p-4 text-center text-sm text-[var(--gray-text)]">
                  No cards found
                </div>
              ) : (
                results.map((card) => (
                  <button
                    key={card.id}
                    onClick={() => {
                      onCardClick(String(card.id));
                      setShowResults(false);
                    }}
                    className="w-full border-b border-[var(--stroke)] p-4 text-left transition hover:bg-[var(--surface)]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <h4 className="font-semibold text-[var(--navy-dark)]">
                            {card.title}
                          </h4>
                          <span className={`text-xs font-semibold capitalize ${getPriorityColor(card.priority)}`}>
                            {card.priority}
                          </span>
                        </div>

                        {card.details && (
                          <p className="mt-1 text-sm text-[var(--gray-text)] line-clamp-2">
                            {card.details}
                          </p>
                        )}

                        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[var(--gray-text)]">
                          <span>in {card.column_title}</span>
                          {card.due_date && (
                            <>
                              <span>•</span>
                              <span>Due {card.due_date}</span>
                            </>
                          )}
                          {card.assigned_user && (
                            <>
                              <span>•</span>
                              <span>Assigned to {card.assigned_user.username}</span>
                            </>
                          )}
                        </div>

                        {card.tags.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1">
                            {card.tags.map((tag) => (
                              <span
                                key={tag.id}
                                className="rounded px-1.5 py-0.5 text-xs font-semibold text-white"
                                style={{ backgroundColor: tag.color }}
                              >
                                {tag.name}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
