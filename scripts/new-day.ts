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
headline: "TODO Will anyone buy [this]? A question, in searchable words"
summary: "TODO one or two plain sentences on what it is and what happened, 50 to 170 characters."
type: "TODO"
# Where buyers will find it. Reuse the exact words from earlier days: Etsy, Google Ads, the Chrome Web Store.
where: "TODO"
# Optional additional channels for multi-channel launches, portfolio tier, MRR (cents), and pre-staged days:
# channels: ["Google Ads", "YouTube"]
# tier: shipped
# mrrCents: 0
# preStagedDays: 1
# Uncomment these fields. Set url to a real product link, or null if there isn't one yet.
# url: null
# hours: 0
# chance is out of 100: how likely it is to earn anything in 30 days. Mine comes first, then the AI's (tools/ai-guess.sh in the notes repo).
# guess: { text: "TODO what I think will happen", chance: TODO, at: "TODO actual time I wrote this guess, with timezone" }
# aiGuess: paste the line tools/ai-guess.sh prints
# A real photo or screenshot, at least 1200px wide, saved beside this file. A day can't publish without one.
# cover: { src: ./cover.jpg, alt: "TODO what the photo shows" }
# Optional: YouTube episode link or ID, and credit if a reader pitched the idea.
# video: "https://www.youtube.com/watch?v=..."
# pitchedBy: { name: "u/handle", url: "https://..." }
draft: true
---

<!-- Open with the thing that actually happened: the print started, the app went into review, someone tried it.
     Who is it for? What do you think they’ll do? If you know why it worked or flopped, show the evidence.
     If you don’t know yet, say what you’re waiting to find out. Add a dated update when you know more.
     Use a real cover, not a mockup of the result. Where the product has a listing, link it back to this day. -->
`,
);
console.log(`new: created ${dir}/index.md (day ${day}, draft). Fill it in, then run: pnpm ship ${String(day).padStart(3, "0")}-${slug}`);
