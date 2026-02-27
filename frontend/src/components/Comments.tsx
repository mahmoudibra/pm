"use client";

import { useState, useEffect } from "react";
import { apiGet, apiPost, apiPut, apiDelete } from "@/lib/api";
import { Button, Textarea, IconButton } from "@/design-system";

interface Comment {
  id: number;
  content: string;
  user: {
    id: number;
    username: string;
  };
  created_at: string;
  updated_at: string;
}

interface CommentsProps {
  cardId: string;
}

export const Comments = ({ cardId }: CommentsProps) => {
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editContent, setEditContent] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const fetchComments = async () => {
    setLoading(true);
    try {
      const res = await apiGet(`/api/cards/${cardId}/comments`);
      if (res.ok) {
        const data = await res.json();
        setComments(data.comments || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchComments();
  }, [cardId]);

  const handleAddComment = async () => {
    if (!newComment.trim()) return;

    setSubmitting(true);
    try {
      const res = await apiPost(`/api/cards/${cardId}/comments`, {
        content: newComment.trim(),
      });
      if (res.ok) {
        setNewComment("");
        await fetchComments();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartEdit = (comment: Comment) => {
    setEditingId(comment.id);
    setEditContent(comment.content);
  };

  const handleSaveEdit = async (commentId: number) => {
    if (!editContent.trim()) return;

    try {
      const res = await apiPut(`/api/comments/${commentId}`, {
        content: editContent.trim(),
      });
      if (res.ok) {
        setEditingId(null);
        setEditContent("");
        await fetchComments();
      }
    } catch (error) {
      console.error("Failed to update comment", error);
    }
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditContent("");
  };

  const handleDeleteComment = async (commentId: number) => {
    if (!confirm("Delete this comment?")) return;

    try {
      const res = await apiDelete(`/api/comments/${commentId}`);
      if (res.ok) {
        await fetchComments();
      }
    } catch (error) {
      console.error("Failed to delete comment", error);
    }
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffMins < 1440) return `${Math.floor(diffMins / 60)}h ago`;
    if (diffMins < 10080) return `${Math.floor(diffMins / 1440)}d ago`;

    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  return (
    <div>
      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--gray-text)]">
        Comments ({comments.length})
      </p>

      {/* Comment List */}
      <div className="space-y-3 mb-4 max-h-[300px] overflow-y-auto">
        {loading ? (
          <p className="text-sm text-[var(--gray-text)]">Loading comments...</p>
        ) : comments.length === 0 ? (
          <p className="text-sm text-[var(--gray-text)]">No comments yet. Be the first to comment!</p>
        ) : (
          comments.map((comment) => (
            <div
              key={comment.id}
              className="rounded-xl border border-[var(--stroke)] bg-[var(--surface)] p-3"
            >
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--primary-blue)] text-xs font-semibold text-white">
                    {comment.user.username.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <span className="text-sm font-semibold text-[var(--navy-dark)]">
                      {comment.user.username}
                    </span>
                    <span className="ml-2 text-xs text-[var(--gray-text)]">
                      {formatDate(comment.created_at)}
                      {comment.created_at !== comment.updated_at && " (edited)"}
                    </span>
                  </div>
                </div>
                <div className="flex gap-1">
                  <IconButton
                    icon="edit"
                    size="small"
                    onClick={() => handleStartEdit(comment)}
                    aria-label="Edit comment"
                  />
                  <IconButton
                    icon="delete"
                    size="small"
                    variant="danger"
                    onClick={() => handleDeleteComment(comment.id)}
                    aria-label="Delete comment"
                  />
                </div>
              </div>

              {editingId === comment.id ? (
                <div className="space-y-2">
                  <Textarea
                    value={editContent}
                    onChange={(e) => setEditContent(e.target.value)}
                    rows={3}
                    autoFocus
                  />
                  <div className="flex gap-2">
                    <Button
                      variant="filled"
                      color="primary"
                      size="small"
                      onClick={() => handleSaveEdit(comment.id)}
                    >
                      Save
                    </Button>
                    <Button
                      variant="outlined"
                      color="neutral"
                      size="small"
                      onClick={handleCancelEdit}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-[var(--navy-dark)] whitespace-pre-wrap">
                  {comment.content}
                </p>
              )}
            </div>
          ))
        )}
      </div>

      {/* New Comment Form */}
      <div className="space-y-3 rounded-xl border border-[var(--stroke)] bg-white p-3">
        <Textarea
          value={newComment}
          onChange={(e) => setNewComment(e.target.value)}
          placeholder="Add a comment..."
          rows={3}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              handleAddComment();
            }
          }}
        />
        <div className="flex justify-between items-center">
          <span className="text-xs text-[var(--gray-text)]">
            Press Cmd/Ctrl + Enter to submit
          </span>
          <Button
            variant="filled"
            color="primary"
            size="small"
            onClick={handleAddComment}
            disabled={!newComment.trim() || submitting}
          >
            {submitting ? "Adding..." : "Add Comment"}
          </Button>
        </div>
      </div>
    </div>
  );
};
