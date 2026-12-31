// Lists the published days whose day 7 or day 30 count is missing.
//   pnpm due
// A check is done when metrics.json has a reading taken on or after the due date. Readers' bets don't count as one. Day 30 also covers a missed day 7.
import { existsSync, readFileSync } from "node:fs";
import { CONTENT_DIR } from "../src/lib/site.ts";
import { readDays } from "./front.ts";

const DAY = 86_400_000;
const now = Date.now();
let due = 0;
for (const { id, draft, publishedAt } of readDays()) {
  if (draft || !publishedAt) continue;
  const metrics = `${CONTENT_DIR}/${id}/metrics.json`;
  const all: { at: string; label: string }[] = existsSync(metrics) ? JSON.parse(readFileSync(metrics, "utf8")).readings : [];
  const readings = all.filter((r) => r.label !== "Bet yes" && r.label !== "Bet no");
  const last = Math.max(0, ...readings.map((r) => Date.parse(r.at)));
  const check = [30, 7].find((d) => now >= Date.parse(publishedAt) + d * DAY);
  if (!check || last >= Date.parse(publishedAt) + check * DAY) continue;
  due++;
  console.log(`${id}: day ${check} count. Last count: ${last ? new Date(last).toISOString().slice(0, 10) : "none"}`);
}
console.log(due ? `due: ${due} to count. Record each with: pnpm metric <folder> "Saw it" <number>` : "due: nothing to count.");
