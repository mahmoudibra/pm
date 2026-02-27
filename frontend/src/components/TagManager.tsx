"use client";

import { useState, useEffect } from "react";
import { apiGet, apiPost, apiPut, apiDelete } from "@/lib/api";
import { Button, Input, Icon } from "@/design-system";

interface Tag {
  id: number;
  name: string;
  color: string;
}

interface TagManagerProps {
  boardId: number | null;
  cardId: string | null;
  cardTags: Tag[];
  onTagsChanged: () => void;
}

const TAG_COLORS = [
  "#ef4444", // red
  "#f97316", // orange
  "#eab308", // yellow
  "#22c55e", // green
  "#3b82f6", // blue
  "#8b5cf6", // purple
  "#ec4899", // pink
  "#888888", // gray
];

export const TagManager = ({ boardId, cardId, cardTags, onTagsChanged }: TagManagerProps) => {
  const [allTags, setAllTags] = useState<Tag[]>([]);
  const [showCreateTag, setShowCreateTag] = useState(false);
  const [newTagName, setNewTagName] = useState("");
  const [newTagColor, setNewTagColor] = useState(TAG_COLORS[0]);
  const [loading, setLoading] = useState(false);

  const fetchTags = async () => {
    if (!boardId) return;
    const res = await apiGet(`/api/boards/${boardId}/tags`);
    if (res.ok) {
      const data = await res.json();
      setAllTags(data.tags || []);
    }
  };

  useEffect(() => {
    fetchTags();
  }, [boardId]);

  const handleCreateTag = async () => {
    if (!boardId || !newTagName.trim()) return;

    setLoading(true);
    try {
      const res = await apiPost(`/api/boards/${boardId}/tags`, {
        name: newTagName.trim(),
        color: newTagColor,
      });
      if (res.ok) {
        setNewTagName("");
        setNewTagColor(TAG_COLORS[0]);
        setShowCreateTag(false);
        await fetchTags();
      }
    } finally {
      setLoading(false);
    }
  };

  const handleAddTagToCard = async (tagId: number) => {
    if (!cardId) return;

    try {
      await apiPost(`/api/cards/${cardId}/tags/${tagId}`, {});
      onTagsChanged();
      await fetchTags();
    } catch (error) {
      console.error("Failed to add tag", error);
    }
  };

  const handleRemoveTagFromCard = async (tagId: number) => {
    if (!cardId) return;

    try {
      await apiDelete(`/api/cards/${cardId}/tags/${tagId}`);
      onTagsChanged();
      await fetchTags();
    } catch (error) {
      console.error("Failed to remove tag", error);
    }
  };

  const availableTags = allTags.filter(
    tag => !cardTags.some(ct => ct.id === tag.id)
  );

  const cardTagIds = new Set(cardTags.map(t => t.id));

  return (
    <div>
      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--gray-text)]">
        Tags
      </p>

      {/* Current Tags */}
      <div className="flex flex-wrap gap-2 mb-3">
        {cardTags.length === 0 ? (
          <p className="text-sm text-[var(--gray-text)]">No tags yet</p>
        ) : (
          cardTags.map((tag) => (
            <button
              key={tag.id}
              onClick={() => handleRemoveTagFromCard(tag.id)}
              className="group flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold text-white transition hover:opacity-80"
              style={{ backgroundColor: tag.color }}
            >
              <span>{tag.name}</span>
              <Icon name="close" size={14} className="opacity-0 group-hover:opacity-100" />
            </button>
          ))
        )}
      </div>

      {/* Available Tags */}
      {availableTags.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-medium text-[var(--gray-text)]">
            Add existing tag:
          </p>
          <div className="flex flex-wrap gap-2 mb-3">
            {availableTags.map((tag) => (
              <button
                key={tag.id}
                onClick={() => handleAddTagToCard(tag.id)}
                className="flex items-center gap-1.5 rounded-lg border-2 px-2.5 py-1 text-xs font-semibold transition hover:scale-105"
                style={{
                  borderColor: tag.color,
                  color: tag.color,
                }}
              >
                <span>{tag.name}</span>
                <Icon name="add" size={14} />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Create New Tag */}
      {showCreateTag ? (
        <div className="rounded-xl border border-[var(--stroke)] bg-[var(--surface)] p-3 space-y-3">
          <Input
            value={newTagName}
            onChange={(e) => setNewTagName(e.target.value)}
            placeholder="Tag name"
            size="small"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === "Enter") handleCreateTag();
              if (e.key === "Escape") {
                setShowCreateTag(false);
                setNewTagName("");
              }
            }}
          />

          <div>
            <p className="mb-2 text-xs font-medium text-[var(--gray-text)]">Color:</p>
            <div className="flex flex-wrap gap-2">
              {TAG_COLORS.map((color) => (
                <button
                  key={color}
                  onClick={() => setNewTagColor(color)}
                  className="h-7 w-7 rounded-lg border-2 transition hover:scale-110"
                  style={{
                    backgroundColor: color,
                    borderColor: newTagColor === color ? "#000" : "transparent",
                  }}
                  aria-label={`Select color ${color}`}
                />
              ))}
            </div>
          </div>

          <div className="flex gap-2">
            <Button
              variant="filled"
              color="primary"
              size="small"
              onClick={handleCreateTag}
              disabled={!newTagName.trim() || loading}
            >
              {loading ? "Creating..." : "Create"}
            </Button>
            <Button
              variant="outlined"
              color="neutral"
              size="small"
              onClick={() => {
                setShowCreateTag(false);
                setNewTagName("");
              }}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <Button
          variant="text"
          color="primary"
          size="small"
          startIcon="add"
          onClick={() => setShowCreateTag(true)}
        >
          Create New Tag
        </Button>
      )}
    </div>
  );
};
