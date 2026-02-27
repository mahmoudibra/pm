"use client";

import { useState, useEffect } from "react";
import { apiGet } from "@/lib/api";
import { Icon, IconButton } from "@/design-system";

interface BoardStats {
  total_cards: number;
  completed_cards: number;
  completion_rate: number;
  priority_counts: Record<string, number>;
  column_counts: Record<string, number>;
  overdue: number;
  due_soon: number;
  assigned: number;
  unassigned: number;
  tag_stats: Array<{ name: string; color: string; count: number }>;
  recent_activity: number;
  comment_count: number;
}

interface DashboardProps {
  boardId: number | null;
  open: boolean;
  onClose: () => void;
}

export const Dashboard = ({ boardId, open, onClose }: DashboardProps) => {
  const [stats, setStats] = useState<BoardStats | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchStats = async () => {
    if (!boardId) return;

    setLoading(true);
    try {
      const res = await apiGet(`/api/boards/${boardId}/stats`);
      if (res.ok) {
        const data = await res.json();
        setStats(data);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && boardId) {
      fetchStats();
    }
  }, [open, boardId]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={onClose}>
      <div
        className="mx-4 w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl border border-[var(--stroke)] bg-white p-8 shadow-[var(--elevation-5)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[var(--navy-dark)]">
              Board Analytics
            </h2>
            <p className="mt-1 text-sm text-[var(--gray-text)]">
              Comprehensive insights into your board's activity
            </p>
          </div>
          <IconButton
            icon="close"
            size="medium"
            onClick={onClose}
            aria-label="Close dashboard"
          />
        </div>

        {loading ? (
          <p className="text-center text-[var(--gray-text)]">Loading statistics...</p>
        ) : !stats ? (
          <p className="text-center text-[var(--gray-text)]">No data available</p>
        ) : (
          <div className="space-y-6">
            {/* Overview Cards */}
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div className="rounded-2xl border border-[var(--stroke)] bg-gradient-to-br from-blue-50 to-white p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
                  Total Cards
                </p>
                <p className="mt-2 font-display text-3xl font-bold text-blue-900">
                  {stats.total_cards}
                </p>
              </div>

              <div className="rounded-2xl border border-[var(--stroke)] bg-gradient-to-br from-green-50 to-white p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-green-600">
                  Completed
                </p>
                <p className="mt-2 font-display text-3xl font-bold text-green-900">
                  {stats.completed_cards}
                </p>
                <p className="text-xs text-green-600">{stats.completion_rate}%</p>
              </div>

              <div className="rounded-2xl border border-[var(--stroke)] bg-gradient-to-br from-red-50 to-white p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-red-600">
                  Overdue
                </p>
                <p className="mt-2 font-display text-3xl font-bold text-red-900">
                  {stats.overdue}
                </p>
              </div>

              <div className="rounded-2xl border border-[var(--stroke)] bg-gradient-to-br from-yellow-50 to-white p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-yellow-600">
                  Due Soon
                </p>
                <p className="mt-2 font-display text-3xl font-bold text-yellow-900">
                  {stats.due_soon}
                </p>
              </div>
            </div>

            {/* Priority Distribution */}
            <div className="rounded-2xl border border-[var(--stroke)] bg-[var(--surface)] p-6">
              <h3 className="mb-4 font-display text-lg font-semibold text-[var(--navy-dark)]">
                Priority Distribution
              </h3>
              <div className="space-y-3">
                {["urgent", "high", "medium", "low"].map((priority) => {
                  const count = stats.priority_counts[priority] || 0;
                  const percentage = stats.total_cards > 0 ? (count / stats.total_cards) * 100 : 0;
                  const colors = {
                    urgent: "bg-red-500",
                    high: "bg-orange-500",
                    medium: "bg-blue-500",
                    low: "bg-gray-400",
                  };

                  return (
                    <div key={priority}>
                      <div className="mb-1 flex items-center justify-between text-sm">
                        <span className="font-medium capitalize text-[var(--navy-dark)]">
                          {priority}
                        </span>
                        <span className="text-[var(--gray-text)]">
                          {count} ({Math.round(percentage)}%)
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                        <div
                          className={`h-full ${colors[priority as keyof typeof colors]}`}
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Column Distribution */}
            <div className="rounded-2xl border border-[var(--stroke)] bg-[var(--surface)] p-6">
              <h3 className="mb-4 font-display text-lg font-semibold text-[var(--navy-dark)]">
                Cards by Column
              </h3>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {Object.entries(stats.column_counts).map(([column, count]) => (
                  <div key={column} className="rounded-xl border border-[var(--stroke)] bg-white p-3">
                    <p className="text-xs font-semibold text-[var(--gray-text)]">{column}</p>
                    <p className="mt-1 font-display text-2xl font-bold text-[var(--navy-dark)]">
                      {count}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Assignment Status */}
            <div className="rounded-2xl border border-[var(--stroke)] bg-[var(--surface)] p-6">
              <h3 className="mb-4 font-display text-lg font-semibold text-[var(--navy-dark)]">
                Assignment Status
              </h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-xl bg-blue-50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
                    Assigned
                  </p>
                  <p className="mt-2 font-display text-2xl font-bold text-blue-900">
                    {stats.assigned}
                  </p>
                </div>
                <div className="rounded-xl bg-gray-100 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-gray-600">
                    Unassigned
                  </p>
                  <p className="mt-2 font-display text-2xl font-bold text-gray-900">
                    {stats.unassigned}
                  </p>
                </div>
              </div>
            </div>

            {/* Top Tags */}
            {stats.tag_stats.length > 0 && (
              <div className="rounded-2xl border border-[var(--stroke)] bg-[var(--surface)] p-6">
                <h3 className="mb-4 font-display text-lg font-semibold text-[var(--navy-dark)]">
                  Most Used Tags
                </h3>
                <div className="flex flex-wrap gap-2">
                  {stats.tag_stats.map((tag) => (
                    <div
                      key={tag.name}
                      className="flex items-center gap-2 rounded-lg px-3 py-2 text-white"
                      style={{ backgroundColor: tag.color }}
                    >
                      <span className="font-semibold">{tag.name}</span>
                      <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs">
                        {tag.count}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Activity Summary */}
            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-2xl border border-[var(--stroke)] bg-purple-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-purple-600">
                  Activity (7 days)
                </p>
                <p className="mt-2 font-display text-2xl font-bold text-purple-900">
                  {stats.recent_activity}
                </p>
                <p className="text-xs text-purple-600">changes</p>
              </div>
              <div className="rounded-2xl border border-[var(--stroke)] bg-indigo-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                  Comments
                </p>
                <p className="mt-2 font-display text-2xl font-bold text-indigo-900">
                  {stats.comment_count}
                </p>
                <p className="text-xs text-indigo-600">discussions</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
