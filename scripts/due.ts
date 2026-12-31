// Lists the published days whose day 7 or day 30 count is missing, then the bets in docs/bets.csv that are due a verdict.
//   pnpm due
// A check is done when metrics.json has any reading taken on or after the due date. Day 30 also covers a missed day 7.
import { existsSync, readFileSync } from "node:fs";
import { CONTENT_DIR } from "../src/lib/site.ts";
import { readDays } from "./front.ts";

const DAY = 86_400_000;
const now = Date.now();
let due = 0;
for (const { id, draft, publishedAt } of readDays()) {
  if (draft || !publishedAt) continue;
  const metrics = `${CONTENT_DIR}/${id}/metrics.json`;
  const readings: { at: string }[] = existsSync(metrics) ? JSON.parse(readFileSync(metrics, "utf8")).readings : [];
  const last = Math.max(0, ...readings.map((r) => Date.parse(r.at)));
  const check = [30, 7].find((d) => now >= Date.parse(publishedAt) + d * DAY);
  if (!check || last >= Date.parse(publishedAt) + check * DAY) continue;
  due++;
  console.log(`${id}: day ${check} count. Last count: ${last ? new Date(last).toISOString().slice(0, 10) : "none"}`);
}
const BETS = "docs/bets.csv";
if (existsSync(BETS)) {
  const [head = "", ...rows] = readFileSync(BETS, "utf8").trim().split("\n");
  const cols = head.split(",");
  const today = new Date(now).toISOString().slice(0, 10);
  let open = 0;
  for (const row of rows) {
    // Commas inside a cell are not allowed, so a plain split is enough. A wrong column count means someone added one.
    const cells = row.split(",");
    if (cells.length !== cols.length) throw new Error(`${BETS}: ${cells.length} cells where ${cols.length} are needed: ${row}`);
    const bet = Object.fromEntries(cols.map((c, i) => [c, cells[i]!]));
    if (bet.status !== "live") continue;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(bet.check_on!)) throw new Error(`${BETS}: ${bet.id} is live and needs a check_on date`);
    open++;
    if (bet.check_on! <= today) console.log(`${bet.id}: decide. ${bet.bet}. It worked if: ${bet.sign}`);
  }
  console.log(`bets: ${open} live.`);
}
console.log(due ? `due: ${due} to count. Record each with: pnpm metric <folder> "Saw it" <number>` : "due: nothing to count.");
