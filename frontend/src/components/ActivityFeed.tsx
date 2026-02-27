"use client";

import { useState, useEffect } from "react";
import { apiGet } from "@/lib/api";
import { Icon, IconButton } from "@/design-system";
import JSON5 from "json5";

interface Activity {
  id: number;
  action_type: string;
  entity_type: string;
  entity_id: number;
  details: string;
  username: string;
  created_at: string;
}

interface ActivityFeedProps {
  boardId: number | null;
  open: boolean;
  onClose: () => void;
}

export const ActivityFeed = ({ boardId, open, onClose }: ActivityFeedProps) => {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<string>("all");

  const fetchActivities = async () => {
    if (!boardId) return;

    setLoading(true);
    try {
      const res = await apiGet(`/api/boards/${boardId}/activity?limit=100`);
      if (res.ok) {
        const data = await res.json();
        setActivities(data.activities || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && boardId) {
      fetchActivities();
    }
  }, [open, boardId]);

  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffMins < 1440) return `${Math.floor(diffMins / 60)}h ago`;
    if (diffMins < 10080) return `${Math.floor(diffMins / 1440)}d ago`;

    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit'
    });
  };

  const getActivityIcon = (entityType: string) => {
    switch (entityType) {
      case "board":
        return "dashboard";
      case "card":
        return "drag-indicator";
      case "comment":
        return "chat";
      default:
        return "edit";
    }
  };

  const getActivityColor = (actionType: string) => {
    switch (actionType) {
      case "create":
        return "text-green-600";
      case "update":
        return "text-blue-600";
      case "delete":
        return "text-red-600";
      case "move":
        return "text-purple-600";
      case "add_tag":
        return "text-yellow-600";
      case "remove_tag":
        return "text-orange-600";
      default:
        return "text-gray-600";
    }
  };

  const getActivityMessage = (activity: Activity) => {
    let details: any = {};
    try {
      details = activity.details ? JSON5.parse(activity.details) : {};
    } catch {
      details = {};
    }

    const action = activity.action_type;
    const entity = activity.entity_type;
    const user = activity.username;

    if (action === "create") {
      if (entity === "card") return `${user} created card "${details.title || 'Untitled'}"`;
      if (entity === "column") return `${user} created column "${details.title || 'Untitled'}"`;
      if (entity === "board") return `${user} created board "${details.title || 'Untitled'}"`;
      if (entity === "tag") return `${user} created tag "${details.name || 'Untitled'}"`;
      if (entity === "comment") return `${user} added a comment`;
    }

    if (action === "update") {
      if (entity === "card") return `${user} updated a card`;
      if (entity === "column") return `${user} renamed a column`;
      if (entity === "board") return `${user} updated board settings`;
    }

    if (action === "delete") {
      if (entity === "card") return `${user} deleted card "${details.title || 'a card'}"`;
      if (entity === "column") return `${user} deleted a column`;
      if (entity === "comment") return `${user} deleted a comment`;
    }

    if (action === "move") {
      if (entity === "card") return `${user} moved a card`;
      if (entity === "column") return `${user} reordered columns`;
    }

    if (action === "add_tag") {
      return `${user} added tag "${details.tag_name || 'tag'}"`;
    }

    if (action === "remove_tag") {
      return `${user} removed tag "${details.tag_name || 'tag'}"`;
    }

    return `${user} ${action} ${entity}`;
  };

  const filteredActivities = filter === "all"
    ? activities
    : activities.filter((a) => a.entity_type === filter);

  if (!open) return null;

  return (
    <div className="fixed inset-y-0 right-0 z-50 flex w-[400px] flex-col border-l border-[var(--stroke)] bg-white shadow-[var(--elevation-5)]">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[var(--stroke)] p-6">
        <div>
          <h2 className="font-display text-xl font-semibold text-[var(--navy-dark)]">
            Activity Feed
          </h2>
          <p className="mt-1 text-xs text-[var(--gray-text)]">
            Recent changes to this board
          </p>
        </div>
        <IconButton
          icon="close"
          size="medium"
          onClick={onClose}
          aria-label="Close activity feed"
        />
      </div>

      {/* Filter */}
      <div className="border-b border-[var(--stroke)] p-4">
        <div className="flex gap-2 overflow-x-auto">
          {["all", "card", "column", "comment", "tag"].map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                filter === f
                  ? "bg-[var(--primary-blue)] text-white"
                  : "border border-[var(--stroke)] text-[var(--gray-text)] hover:bg-[var(--surface)]"
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* Activity List */}
      <div className="flex-1 overflow-y-auto p-4">
        {loading ? (
          <p className="text-center text-sm text-[var(--gray-text)]">Loading...</p>
        ) : filteredActivities.length === 0 ? (
          <p className="text-center text-sm text-[var(--gray-text)]">No activity yet</p>
        ) : (
          <div className="space-y-3">
            {filteredActivities.map((activity) => (
              <div
                key={activity.id}
                className="flex gap-3 rounded-xl border border-[var(--stroke)] bg-[var(--surface)] p-3"
              >
                <div className={`mt-1 ${getActivityColor(activity.action_type)}`}>
                  <Icon name={getActivityIcon(activity.entity_type)} size={16} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-[var(--navy-dark)]">
                    {getActivityMessage(activity)}
                  </p>
                  <p className="mt-1 text-xs text-[var(--gray-text)]">
                    {formatTime(activity.created_at)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
