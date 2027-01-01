// Prints what an agent needs to post one day everywhere: the title, a tagged link for each place, and a YouTube description.
//   pnpm kit 019-sticker-club
// Tagged links are how we learn which place sent people. Umami reads them.
import { SITE } from "../src/lib/site.ts";
import { readDays } from "./front.ts";

const id = process.argv[2];
const day = readDays().find((d) => d.id === id);
if (!day) {
  console.error(`kit: no project folder "${id ?? ""}"`);
  process.exit(1);
}
const title = day.field("headline") ?? day.field("title") ?? day.id;
const link = (source: string) => `${SITE.url}/projects/${day.id}/?utm_source=${source}&utm_campaign=day-${String(day.day).padStart(3, "0")}`;
const product = day.field("url");
const missing = ["headline", "summary", "where", "video"].filter((f) => !day.field(f) || /TODO/.test(day.field(f)!));

console.log(`Title for the page and the video
${title}

Links
${["youtube", "youtube-live", "shorts", "x", "threads", "reddit", "instagram", "tiktok", "linkedin", "newsletter", "paid-search", "paid-social", "sponsor"].map((s) => `${s.padEnd(13)} ${link(s)}`).join("\n")}

Shorts can't carry a clickable link. Say the thing's name out loud and set the flagship episode as the related video.
Make viewers the jury, not the pitch: never beg viewers to buy on camera; leave the product link quietly below.

YouTube description
${day.field("summary") ?? "TODO"}

What it cost, what it made and what happened later: ${link("youtube")}
${product ? `The thing itself: ${product}\n` : ""}
Chapters
0:00 TODO the question
TODO at least three, each 10 seconds or longer

I'm Sean. This is day ${day.day} of ${SITE.name}: ${SITE.url}`);
if (day.draft) console.log("\nNot published yet. The links work once the day is live.");
if (missing.length) console.log(`\nStill missing: ${missing.join(", ")}`);
