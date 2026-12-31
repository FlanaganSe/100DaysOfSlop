// Lists the published days whose day 7 or day 30 count is missing.
//   pnpm due
// A check is done when metrics.json has any reading taken on or after the due date. Day 30 also covers a missed day 7.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { CONTENT_DIR } from "../src/lib/site.ts";

const DAY = 86_400_000;
const now = Date.now();
let due = 0;
for (const folder of existsSync(CONTENT_DIR) ? readdirSync(CONTENT_DIR).filter((f) => /^\d{3}-/.test(f)).sort() : []) {
  const file = `${CONTENT_DIR}/${folder}/index.md`;
  if (!existsSync(file)) continue;
  const front = /^---\n([\s\S]*?)\n---\n/.exec(readFileSync(file, "utf8"))?.[1] ?? "";
  const published = /^publishedAt:\s*["']?([^"'\s]+)/m.exec(front)?.[1];
  if (!published || /^draft:\s*true\s*$/m.test(front)) continue;
  const metrics = `${CONTENT_DIR}/${folder}/metrics.json`;
  const readings: { at: string }[] = existsSync(metrics) ? JSON.parse(readFileSync(metrics, "utf8")).readings : [];
  const last = Math.max(0, ...readings.map((r) => Date.parse(r.at)));
  const check = [30, 7].find((d) => now >= Date.parse(published) + d * DAY);
  if (!check || last >= Date.parse(published) + check * DAY) continue;
  due++;
  console.log(`${folder}: day ${check} count. Last count: ${last ? new Date(last).toISOString().slice(0, 10) : "none"}`);
}
console.log(due ? `due: ${due} to count. Record each with: pnpm metric <folder> "Saw it" <number>` : "due: nothing to count.");
