import assert from "node:assert/strict";
import { test } from "node:test";
import { nextJob, type Job } from "./order.ts";

const slots = (count: number) => new Set(Array.from({ length: count }, (_, slot) => slot));
const done = () => ({ row: new Set<number>(), large: new Set<number>() });

test("FA-G-10: Zuerst kommt die Tasche, Bildchen vor Nahansicht, dann der Rest", () => {
  const made = done(), order: string[] = [];
  for (let job: Job | undefined; (job = nextJob(slots(4), [2, 1], made));) { made[job.where].add(job.slot); order.push(`${job.where} ${job.slot}`); }
  assert.deepEqual(order, ["row 2", "row 1", "large 2", "large 1", "row 0", "row 3", "large 0", "large 3"]);
});

test("FA-G-10: Kommt ein Gegenstand dazu, ist sein Bildchen als Nächstes dran", () => {
  const made = done(), bag = new Set([0]);
  made.row.add(0);
  assert.deepEqual(nextJob(slots(9), bag, made), { slot: 0, where: "large" });
  bag.add(7);
  assert.deepEqual(nextJob(slots(9), bag, made), { slot: 7, where: "row" });
});

test("FA-G-10: Was noch nicht geladen ist, hält die anderen nicht auf", () => {
  assert.deepEqual(nextJob(new Set([3]), [0, 3], done()), { slot: 3, where: "row" });
  assert.equal(nextJob(new Set(), [0], done()), undefined);
});
