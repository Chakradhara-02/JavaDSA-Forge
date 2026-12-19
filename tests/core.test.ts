import "fake-indexeddb/auto";
import { test, expect } from "vitest";
import { courseSchema, topics, videoId } from "../src/lib/course";
import { empty, status, useStore, hydrate, proof } from "../src/lib/state";
import { record, percent } from "../src/lib/watch";
const topic = topics[0];
test("curriculum covers both phases with unique questions and problem IDs", () => {
  expect(topics).toHaveLength(24);
  expect(new Set(topics.flatMap((t) => t.problems.map((b) => b.id))).size).toBe(
    120,
  );
  expect(
    new Set(topics.flatMap((t) => t.quiz.map((q) => q.question))).size,
  ).toBe(120);
  expect(
    new Set(topics.flatMap((t) => [t.videoUrl, t.backup.videoUrl])).size,
  ).toBe(48);
  for (const t of topics) {
    expect(
      t.verified && t.backup.verified && t.problems.every((p) => p.verified),
    ).toBe(true);
    const order = t.problems.map((p) =>
      ["Easy", "Medium", "Hard"].indexOf(p.difficulty),
    );
    expect(order).toEqual([...order].sort());
  }
  expect(topics.filter((t) => t.phase === 1)).toHaveLength(6);
  expect(courseSchema.safeParse([...topics, topic]).success).toBe(false);
  expect(courseSchema.safeParse([{ ...topic, notes: [] }]).success).toBe(false);
});
test("accepts video IDs only on supported YouTube hosts", () => {
  expect(videoId(topic.videoUrl)).toBe("BSVKUk58K6U");
  expect(videoId("https://youtu.be/BSVKUk58K6U?t=3")).toBe("BSVKUk58K6U");
  expect(
    videoId("https://youtube.com.invalid/watch?v=BSVKUk58K6U"),
  ).toBeUndefined();
  expect(videoId("javascript:alert(1)")).toBeUndefined();
});
const sample = (pos: number, at: number, rate = 1) => ({ pos, at, rate });
test("seeks, gaps and speed transitions cannot fill the timeline", () => {
  expect(record(undefined, sample(0, 0), sample(99, 500), 100)).toBeUndefined();
  expect(record(undefined, sample(0, 0), sample(5, 5000), 100)).toBeUndefined();
  expect(
    record(undefined, sample(0, 0), sample(1, 500, 2), 100),
  ).toBeUndefined();
  expect(
    record(undefined, sample(0, 0, 2), sample(1, 500, 2), 100)?.ranges,
  ).toEqual([[0, 1]]);
});
test("only unique playback counts and 89.99 percent rounds down", () => {
  const first = record(undefined, sample(0, 0), sample(1, 1000), 10);
  const replay = record(first, sample(0, 1200), sample(1, 2200), 10);
  expect(percent(replay)).toBe(10);
  expect(percent({ duration: 100, ranges: [[0, 89.99]] })).toBe(89);
  expect(
    record(
      {
        duration: 10,
        ranges: [
          [0, 1],
          [2, 3],
        ],
      },
      sample(1, 0),
      sample(2, 1000),
      10,
    )?.ranges,
  ).toEqual([[0, 3]]);
});
test("topic completion uses active video, notes, evidence and quiz score", () => {
  const p = empty(topic.id);
  expect(status(topic, p)).toBe("Not started");
  p.saved = true;
  expect(status(topic, p)).toBe("Not started");
  p.read = [0, 1, 2];
  p.score = 80;
  p.watch[videoId(topic.videoUrl)!] = { duration: 100, ranges: [[0, 90]] };
  expect(status(topic, p)).toBe("In progress");
  p.solutions[1603] = "return true;";
  expect(status(topic, p)).toBe("Done");
  expect(status({ ...topic, locked: true }, p)).toBe("Locked");
  expect(status(topic, { ...p, source: "backup" })).toBe("In progress");
  expect(status(topic, { ...p, score: 60 })).toBe("In progress");
  expect(status(topic, { ...p, read: [0, 1] })).toBe("In progress");
});
test("empty or unsafe URLs are not accepted as evidence", () => {
  expect(proof(" ")).toBe(false);
  expect(proof("https://")).toBe(false);
  expect(proof("https://leetcode.com/problems/two-sum/")).toBe(true);
  expect(proof("return 1;")).toBe(true);
});
test("Dexie round-trips topic progress", async () => {
  useStore.getState().patch(topic.id, { saved: true, score: 80 });
  useStore.setState({ records: {} });
  await hydrate();
  expect(useStore.getState().records[topic.id]).toMatchObject({
    saved: true,
    score: 80,
  });
});
