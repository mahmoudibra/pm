"use client";

import { useState } from "react";
import { apiGet, apiPost } from "@/lib/api";
import { Button, Icon } from "@/design-system";

interface ExportImportProps {
  boardId: number | null;
  onImportComplete: () => void;
}

export const ExportImport = ({ boardId, onImportComplete }: ExportImportProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [importing, setImporting] = useState(false);

  const handleExport = async () => {
    if (!boardId) return;

    try {
      const res = await apiGet(`/api/boards/${boardId}/export`);
      if (res.ok) {
        const data = await res.json();
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `board_${boardId}_${new Date().toISOString().split('T')[0]}.json`;
        a.click();
        URL.revokeObjectURL(url);
        setIsOpen(false);
      }
    } catch (error) {
      console.error("Export failed", error);
      alert("Failed to export board");
    }
  };

  const handleImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setImporting(true);
    try {
      const text = await file.text();
      const boardData = JSON.parse(text);

      const res = await apiPost('/api/boards/import', { board_data: boardData });
      if (res.ok) {
        setIsOpen(false);
        onImportComplete();
        alert("Board imported successfully!");
      } else {
        const error = await res.json();
        alert(`Import failed: ${error.detail || 'Unknown error'}`);
      }
    } catch (error) {
      console.error("Import failed", error);
      alert("Failed to import board. Please check the file format.");
    } finally {
      setImporting(false);
      event.target.value = ""; // Reset file input
    }
  };

  return (
    <>
      <Button
        variant="outlined"
        color="neutral"
        size="small"
        onClick={() => setIsOpen(true)}
      >
        Export/Import
      </Button>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={() => setIsOpen(false)}>
          <div
            className="mx-4 w-full max-w-md rounded-3xl border border-[var(--stroke)] bg-white p-8 shadow-[var(--elevation-5)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-6 flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold text-[var(--navy-dark)]">
                Export / Import
              </h2>
              <button
                onClick={() => setIsOpen(false)}
                className="rounded-lg p-1 hover:bg-[var(--surface)]"
              >
                <Icon name="close" size={20} />
              </button>
            </div>

            <div className="space-y-4">
              {/* Export */}
              <div className="rounded-xl border border-[var(--stroke)] bg-[var(--surface)] p-4">
                <h3 className="mb-2 text-sm font-semibold text-[var(--navy-dark)]">
                  Export Current Board
                </h3>
                <p className="mb-3 text-xs text-[var(--gray-text)]">
                  Download board data as JSON. Includes all cards, columns, tags, and metadata.
                </p>
                <Button
                  variant="filled"
                  color="primary"
                  size="small"
                  onClick={handleExport}
                  disabled={!boardId}
                  className="w-full"
                >
                  Download JSON
                </Button>
              </div>

              {/* Import */}
              <div className="rounded-xl border border-[var(--stroke)] bg-[var(--surface)] p-4">
                <h3 className="mb-2 text-sm font-semibold text-[var(--navy-dark)]">
                  Import Board
                </h3>
                <p className="mb-3 text-xs text-[var(--gray-text)]">
                  Upload a JSON file to create a new board. All cards, columns, and tags will be imported.
                </p>
                <label className="block">
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={handleImport}
                    disabled={importing}
                    className="hidden"
                  />
                  <Button
                    variant="outlined"
                    color="primary"
                    size="small"
                    disabled={importing}
                    className="w-full"
                    onClick={(e) => {
                      e.preventDefault();
                      (e.target as HTMLElement).previousElementSibling?.dispatchEvent(new MouseEvent('click'));
                    }}
                  >
                    {importing ? "Importing..." : "Choose File"}
                  </Button>
                </label>
              </div>

              <div className="rounded-xl bg-blue-50 p-3">
                <div className="flex items-start gap-2">
                  <Icon name="info" size={16} className="mt-0.5 text-blue-600" />
                  <p className="text-xs text-blue-900">
                    Exported boards can be shared with others or used as backups. Importing creates a new board without affecting existing boards.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
