// Promotes a privately pre-staged business folder into the next numbered day folder, preserving its historical ledger.json.
//   pnpm promote ~/100d/misc/100-days-notes/staging/polsia-vs-sean "Polsia vs. Me"
// Pre-staged costs keep their real timestamps and categories; nothing touches the public repo until you promote and ship.
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { CONTENT_DIR, SITE } from "../src/lib/site.ts";

const [rawDir, titleArg] = process.argv.slice(2);
const die = (msg: string): never => {
  console.error(`promote: ${msg}`);
  process.exit(1);
};
if (!rawDir) die('usage: pnpm promote <staged-dir> ["Title"]');

const stagedDir = resolve(rawDir.replace(/^~(?=\/|$)/, process.env.HOME ?? ""));
if (!existsSync(stagedDir)) die(`staged folder not found: ${stagedDir}`);

const slug = basename(stagedDir).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) die(`staged folder name cannot become a clean slug: "${basename(stagedDir)}"`);

const title = titleArg ?? slug.split("-").map((w) => w[0]!.toUpperCase() + w.slice(1)).join(" ");
const days = existsSync(CONTENT_DIR) ? readdirSync(CONTENT_DIR).map((f) => Number(/^(\d{3})-/.exec(f)?.[1])).filter(Boolean) : [];
const day = Math.max(0, ...days) + 1;
if (day > SITE.totalDays) die(`all ${SITE.totalDays} days are used`);

const id = `${String(day).padStart(3, "0")}-${slug}`;
const dest = join(CONTENT_DIR, id);
mkdirSync(dest, { recursive: true });

// Compute preStagedDays from the earliest pre-staged ledger entry if any exists.
let preStagedDays: number | undefined;
const stagedLedger = join(stagedDir, "ledger.json");
let ledgerCount = 0;
if (existsSync(stagedLedger)) {
  const parsed = JSON.parse(readFileSync(stagedLedger, "utf8")) as { entries?: { at: string }[] };
  const entries = parsed.entries ?? [];
  ledgerCount = entries.length;
  if (entries.length) {
    const earliest = Math.min(...entries.map((e) => Date.parse(e.at)).filter((t) => !Number.isNaN(t)));
    if (Number.isFinite(earliest)) {
      const diff = Math.floor((Date.now() - earliest) / 86_400_000);
      if (diff >= 1) preStagedDays = diff;
    }
    copyFileSync(stagedLedger, join(dest, "ledger.json"));
  }
}

// Copy any real cover image already saved in the staged folder.
let coverLine = '# cover: { src: ./cover.jpg, alt: "TODO what the photo shows" }';
for (const ext of ["jpg", "jpeg", "png", "webp"]) {
  const src = join(stagedDir, `cover.${ext}`);
  if (existsSync(src)) {
    copyFileSync(src, join(dest, `cover.${ext}`));
    coverLine = `cover: { src: ./cover.${ext}, alt: "TODO what the photo shows" }`;
    break;
  }
}

writeFileSync(
  join(dest, "index.md"),
  `---
title: ${JSON.stringify(title)}
headline: "TODO Will anyone pay for [this]? A question, in searchable words"
summary: "TODO one or two plain sentences on what it is and what happened, 50 to 170 characters."
type: "TODO"
where: "TODO"
# channels: ["Google Ads", "YouTube"]
# tier: shipped
# mrrCents: 0
${preStagedDays ? `preStagedDays: ${preStagedDays}` : "# preStagedDays: 1"}
# url: null
# hours: 0
# guess: { text: "TODO what I think will happen", chance: TODO, at: "TODO actual time I wrote this guess, with timezone" }
# aiGuess: paste the line tools/ai-guess.sh prints
${coverLine}
# video: "https://www.youtube.com/watch?v=..."
# pitchedBy: { name: "u/handle", url: "https://..." }
draft: true
---

<!-- Promoted from ${stagedDir}. Disclose any pre-staged prep/ordering time plainly in the story. -->
`,
);

console.log(`promote: created ${dest}/index.md (day ${day}, draft)${ledgerCount ? ` with ${ledgerCount} pre-staged ledger entr${ledgerCount === 1 ? "y" : "ies"}` : ""}${preStagedDays ? ` (preStagedDays: ${preStagedDays})` : ""}`);
