import assert from "node:assert/strict";
import { test } from "node:test";
import { nextJob, type Job } from "./order.ts";

const done = () => ({ row: new Set<number>(), large: new Set<number>() });

test("FA-G-10: Zuerst kommt die Tasche, Bildchen vor Nahansicht, dann der Rest", () => {
  const made = done(), order: string[] = [];
  for (let job: Job | undefined; (job = nextJob(4, [2, 1], made));) { made[job.where].add(job.slot); order.push(`${job.where} ${job.slot}`); }
  assert.deepEqual(order, ["row 2", "row 1", "large 2", "large 1", "row 0", "row 3", "large 0", "large 3"]);
});

test("FA-G-10: Kommt ein Gegenstand dazu, ist sein Bildchen als Nächstes dran", () => {
  const made = done(), bag = new Set([0]);
  made.row.add(0);
  assert.deepEqual(nextJob(9, bag, made), { slot: 0, where: "large" });
  bag.add(7);
  assert.deepEqual(nextJob(9, bag, made), { slot: 7, where: "row" });
});
