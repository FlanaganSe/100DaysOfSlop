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
headline: "TODO describe it to someone who hasn’t heard the name"
summary: "TODO one or two plain sentences on what it is and what happened, 50 to 170 characters."
type: "TODO"
# Uncomment these three fields when you fill them in.
# url: "TODO where someone can try it, order it or hire me"
# hours: 0
# guess: { text: "TODO what I think will happen", at: "TODO actual time I wrote this guess, with timezone" }
draft: true
---

<!-- Who can use it today? Who might pay, and for what? If ads are only planned, say so.
     Who saw it, what did they do, and over what period? Say what you don’t know yet.
     Put “Day N of 100 Days of Slop” with a link to this page on the thing itself, where it has somewhere to go.
     Before shipping: a real cover, 80 words, and the guess you dated before launch. -->
`,
);
console.log(`new: created ${dir}/index.md (day ${day}, draft). Fill it in, then run: pnpm ship ${String(day).padStart(3, "0")}-${slug}`);
