import { expect, it } from "vitest";
import type { Design } from "../src/lib/design-context";
import { newHistory, record, redo, undo } from "../src/lib/history";

const design = (width: number, updatedAt = `t${width}`): Design => ({
  id: "d", name: "Home", customerName: "", createdAt: "", updatedAt, outdoor: [],
  rooms: [{ id: "a", name: "a", furniture: [], room: { width, length: 4, height: 2.7, wallColor: "#fff", floorColor: "#fff" } }],
});
const width = (h: { present: Design | null }) => h.present!.rooms[0].room.width;

it("undoes a whole drag at once, and redoes it", () => {
  let h = newHistory(design(3));
  for (const w of [3.1, 3.2, 3.3]) h = record(h, design(w), 1);
  h = record(h, design(5), 2);
  expect(width(h = undo(h))).toBe(3.3);
  expect(width(h = undo(h))).toBe(3);
  // Back at the saved version, so there is nothing left to save
  expect(h.present!.updatedAt).toBe("t3");
  expect(undo(h)).toBe(h);
  expect(width(h = redo(redo(h)))).toBe(5);
  expect(redo(h)).toBe(h);
});

it("forgets undone steps after a new edit, even in the same gesture", () => {
  let h = record(newHistory(design(3)), design(4), 1);
  h = record(undo(h), design(6), 1);
  expect(h.future).toHaveLength(0);
  expect(width(undo(h))).toBe(3);
});

it("ignores edits that change nothing", () => {
  const h = newHistory(design(3));
  expect(record(h, design(3, "later"), 1)).toBe(h);
});

it("keeps the name from the save dialog and a limited number of steps", () => {
  let h = newHistory(design(1));
  for (let i = 2; i < 150; i++) h = record(h, design(i), i);
  expect(h.past).toHaveLength(100);
  h = { ...h, present: { ...h.present!, name: "Beach house" } };
  expect(undo(h).present!.name).toBe("Beach house");
});
