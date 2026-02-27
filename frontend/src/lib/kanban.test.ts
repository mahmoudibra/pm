import { moveCardLocally, type BoardData } from "@/lib/kanban";

const makeBoard = (): BoardData => ({
  columns: [
    { id: "col-a", title: "A", cardIds: ["card-1", "card-2"] },
    { id: "col-b", title: "B", cardIds: ["card-3"] },
  ],
  cards: {
    "card-1": { id: "card-1", title: "Card 1", details: "" },
    "card-2": { id: "card-2", title: "Card 2", details: "" },
    "card-3": { id: "card-3", title: "Card 3", details: "" },
  },
});

describe("moveCardLocally", () => {
  it("reorders cards in the same column", () => {
    const result = moveCardLocally(makeBoard(), "card-2", "card-1");
    expect(result.columns[0].cardIds).toEqual(["card-2", "card-1"]);
  });

  it("moves a card to another column", () => {
    const result = moveCardLocally(makeBoard(), "card-2", "card-3");
    expect(result.columns[0].cardIds).toEqual(["card-1"]);
    expect(result.columns[1].cardIds).toEqual(["card-2", "card-3"]);
  });

  it("drops a card to the end of a column", () => {
    const result = moveCardLocally(makeBoard(), "card-1", "col-b");
    expect(result.columns[0].cardIds).toEqual(["card-2"]);
    expect(result.columns[1].cardIds).toEqual(["card-3", "card-1"]);
  });

  it("returns the same board when card is dropped on itself", () => {
    const board = makeBoard();
    const result = moveCardLocally(board, "card-1", "card-1");
    expect(result).toBe(board);
  });
});
