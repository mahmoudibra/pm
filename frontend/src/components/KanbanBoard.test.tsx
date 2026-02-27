import { render, screen, waitFor } from "@testing-library/react";
import { KanbanBoard } from "@/components/KanbanBoard";

const MOCK_BOARD = {
  columns: [
    {
      id: 1,
      title: "Backlog",
      position: 0,
      cards: [
        { id: 1, title: "Card A", details: "Details A", position: 0 },
        { id: 2, title: "Card B", details: "", position: 1 },
      ],
    },
    {
      id: 2,
      title: "In Progress",
      position: 1,
      cards: [{ id: 3, title: "Card C", details: "Details C", position: 0 }],
    },
  ],
};

function mockFetch(url: string, options?: RequestInit) {
  const method = options?.method || "GET";

  if (url === "/api/board" && method === "GET") {
    return Promise.resolve({
      ok: true,
      status: 200,
      json: () => Promise.resolve(MOCK_BOARD),
    });
  }
  if (url.startsWith("/api/columns/") && method === "PUT") {
    return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({}) });
  }
  if (url === "/api/cards" && method === "POST") {
    return Promise.resolve({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ id: 99, title: "New", details: "", position: 0 }),
    });
  }
  if (url.startsWith("/api/cards/") && method === "DELETE") {
    return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({}) });
  }
  return Promise.resolve({ ok: false, status: 404, json: () => Promise.resolve({}) });
}

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn(mockFetch));
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("KanbanBoard", () => {
  it("renders columns from API", async () => {
    render(<KanbanBoard username="testuser" onLogout={vi.fn()} />);
    await waitFor(() => {
      expect(screen.getByTestId("column-1")).toBeInTheDocument();
      expect(screen.getByTestId("column-2")).toBeInTheDocument();
    });
  });

  it("displays card titles", async () => {
    render(<KanbanBoard username="testuser" onLogout={vi.fn()} />);
    await waitFor(() => {
      expect(screen.getByText("Card A")).toBeInTheDocument();
      expect(screen.getByText("Card C")).toBeInTheDocument();
    });
  });

  it("shows the username", async () => {
    render(<KanbanBoard username="testuser" onLogout={vi.fn()} />);
    await waitFor(() => {
      expect(screen.getByText("testuser")).toBeInTheDocument();
    });
  });
});
