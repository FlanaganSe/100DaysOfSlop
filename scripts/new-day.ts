// Creates the folder for the next day with a filled-in index.md to edit.
//   pnpm new sticker-club "Sticker Club"
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { CONTENT_DIR, SITE } from "../src/lib/site.ts";

const [slug, title] = process.argv.slice(2);
const die = (msg: string): never => {
  console.error(`new: ${msg}`);
  process.exit(1);
};
if (!slug || !title) die('usage: pnpm new <short-name> "<Title>"   e.g. pnpm new sticker-club "Sticker Club"');
if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug as string)) die(`short name must be lowercase words joined by dashes, got "${slug}"`);

const days = existsSync(CONTENT_DIR) ? readdirSync(CONTENT_DIR).map((f) => Number(/^(\d{3})-/.exec(f)?.[1])).filter(Boolean) : [];
const day = Math.max(0, ...days) + 1;
if (day > SITE.totalDays) die(`all ${SITE.totalDays} days are used`);
const dir = `${CONTENT_DIR}/${String(day).padStart(3, "0")}-${slug}`;
mkdirSync(dir, { recursive: true });
writeFileSync(
  `${dir}/index.md`,
  `---
title: ${JSON.stringify(title)}
summary: "TODO one or two plain sentences on what it is and what happened, 50 to 170 characters."
type: "TODO"
icon: circle-dot
url: "TODO where a stranger can use or buy it; at the least, the GitHub repo"
hours: 0
guess: { text: "TODO what I think will happen", at: ${new Date().toISOString()} }
draft: true
---

<!-- Open with the one detail you could not have written yesterday. No fixed headings.
     Cover: who it was for, what a stranger can do with it today, who saw it, what they did.
     Before pnpm ship: 80 words, a cover photo, the url, the hours, and the guess (write it now, before anyone has seen the thing). -->
`,
);
console.log(`new: created ${dir}/index.md (day ${day}, draft). Fill it in, then run: pnpm ship ${String(day).padStart(3, "0")}-${slug}`);
