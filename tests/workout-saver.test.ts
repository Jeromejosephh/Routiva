import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Workout } from "@/lib/workout";
import { createSaver, type SaveResult } from "@/lib/workout-saver";

const workout = (id: string, note = ""): Workout => ({
  id,
  splitDayId: null,
  dayName: "Workout",
  localDate: "2026-12-30",
  note,
  finished: false,
  plan: null,
  lines: [],
});

let drafts: Map<string, Workout>;
let send: ReturnType<typeof vi.fn<(w: Workout) => Promise<SaveResult>>>;
const make = () =>
  createSaver(send, {
    read: () => [...drafts.values()],
    put: (w) => void drafts.set(w.id, w),
    drop: (id) => void drafts.delete(id),
  });
const sentNotes = () => send.mock.calls.map(([w]) => w.note);

beforeEach(() => {
  vi.useFakeTimers();
  drafts = new Map();
  send = vi.fn(async () => ({}));
});
afterEach(() => vi.useRealTimers());

it("keeps a copy until it's saved, and sends quick changes once", async () => {
  const saver = make();
  saver.save(workout("a", "1"));
  saver.save(workout("a", "2"));
  expect(drafts.get("a")?.note).toBe("2");
  await vi.advanceTimersByTimeAsync(1000);
  expect(sentNotes()).toEqual(["2"]);
  expect(drafts.size).toBe(0);
  expect(saver.getStatus().state).toBe("saved");
});

it("never has two saves going, and finishes with the newest", async () => {
  let finishFirst: (result: SaveResult) => void = () => {};
  send.mockImplementationOnce(() => new Promise((done) => (finishFirst = done)));
  const saver = make();
  saver.save(workout("a", "old"));
  await vi.advanceTimersByTimeAsync(1000);
  saver.save(workout("a", "new"));
  saver.save(workout("b", "other"));
  await vi.advanceTimersByTimeAsync(5000);
  expect(sentNotes()).toEqual(["old"]);
  finishFirst({});
  await vi.advanceTimersByTimeAsync(1000);
  expect(sentNotes()).toEqual(["old", "new", "other"]);
  expect(drafts.size).toBe(0);
});

it("keeps trying when there's no signal", async () => {
  send.mockRejectedValueOnce(new Error("offline"));
  const saver = make();
  saver.save(workout("a"));
  await vi.advanceTimersByTimeAsync(1000);
  expect(saver.getStatus()).toMatchObject({ state: "error" });
  expect(drafts.size).toBe(1);
  await vi.advanceTimersByTimeAsync(10000);
  expect(drafts.size).toBe(0);
});

it("sends what an earlier visit couldn't save", async () => {
  drafts.set("a", workout("a", "left over"));
  make().start();
  await vi.advanceTimersByTimeAsync(0);
  expect(sentNotes()).toEqual(["left over"]);
});

it("doesn't repeat a save that can never work, but keeps the copy", async () => {
  send.mockResolvedValue({ error: "Already started", conflict: true });
  const saver = make();
  saver.save(workout("a"));
  await vi.advanceTimersByTimeAsync(60000);
  expect(send).toHaveBeenCalledTimes(1);
  expect(drafts.size).toBe(1);
  expect(saver.getStatus()).toMatchObject({ state: "error", conflictId: "a" });
});

it("lets go of a deleted workout, waiting for a save already on its way", async () => {
  let finish: (result: SaveResult) => void = () => {};
  send.mockImplementationOnce(() => new Promise((done) => (finish = done)));
  const saver = make();
  saver.save(workout("a", "1"));
  await vi.advanceTimersByTimeAsync(1000);
  saver.save(workout("a", "2"));

  let discarded = false;
  const done = saver.discard("a").then(() => (discarded = true));
  await vi.advanceTimersByTimeAsync(100);
  expect(discarded).toBe(false);
  finish({});
  await done;
  await vi.advanceTimersByTimeAsync(20000);
  expect(sentNotes()).toEqual(["1"]);
  expect(drafts.size).toBe(0);
});
