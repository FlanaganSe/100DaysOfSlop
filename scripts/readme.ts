// Rewrites the list of days in README.md, so the GitHub page is one more way in. `pnpm ship` runs it.
// No money in the list: it would go stale. The site has the numbers.
import { readFileSync, writeFileSync } from "node:fs";
import { SITE } from "../src/lib/site.ts";
import { readDays } from "./front.ts";

const start = "<!-- days:start -->";
const end = "<!-- days:end -->";
const file = process.env.README_FILE ?? "README.md";
const text = readFileSync(file, "utf8");
const i = text.indexOf(start);
const j = text.indexOf(end);
if (i < 0 || j < i) {
  console.error(`readme: ${file} needs ${start} and ${end}`);
  process.exit(1);
}
const safe = (s: string) => s.replace(/[[\]]/g, "");
const days = readDays().filter((d) => !d.draft && d.publishedAt);
const list = days.length
  ? days.map((d) => `- Day ${d.day}: [${safe(d.field("headline") ?? d.field("title") ?? d.id)}](${SITE.url}/projects/${d.id}/)`).join("\n")
  : "Day 1 is next.";
writeFileSync(file, `${text.slice(0, i + start.length)}\n${list}\n${text.slice(j)}`);
console.log(`readme: ${days.length} day(s) listed in ${file}`);
