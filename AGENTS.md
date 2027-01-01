# 100 Days of Slop

One main project started each day for 100 days. Each gets a page with my guess, what happened, what it cost and what it made.
Live at https://100daysofslop.com. This repo is the whole site.

It is a static Astro site served from Cloudflare as plain files. There is no database, no server code
and no client framework. Everything a reader sees comes from the folders in `src/content/projects/`.

## Publish a day

    pnpm new sticker-club "Sticker Club"

That creates `src/content/projects/NNN-sticker-club/index.md` for the next day number, marked as a
draft with no date. The folder name is the day number and the page address, so never rename a published folder.

A project folder holds:

| File | What it is |
|---|---|
| `index.md` | Required. Front matter plus the write-up in Markdown. Fields and limits are in `src/content.config.ts`. |
| `ledger.json` | Optional. Every dollar in and out. Totals everywhere are added up from this file; never type a total by hand. |
| `cover.jpg` | Required to publish: a real photo or screenshot at least 1200px wide (`.png` and `.webp` work too). Reference it in `index.md` as `cover: { src: ./cover.jpg, alt: "..." }`. |
| `metrics.json` | Optional. Dated readings of anything that is not money (installs, views, units sold). Add with `pnpm metric`. The page shows the latest value per label. |
| `transcript.md` | Optional. The video's corrected transcript, no front matter. Shown folded under the write-up. |
| `updates/YYYY-MM-DD-short-name.md` | Optional later news, one small file each, with `at` and `headline` in the front matter. Add news here; do not rewrite an old write-up. Each one also gets its own page and share image at `/projects/<folder>/<file-name>/`. |

Run `pnpm look NNN-sticker-club` to see the draft as it will look, with every publishing check, without publishing it.
Then run `pnpm ship NNN-sticker-club` (it removes the draft flag and stamps `publishedAt` with the
time it really goes live), run `pnpm build`, and push to `main`. The build refuses a published day
with no cover, no `url` field, no positive `hours`, no `guess` dated before publishing, or a write-up under 80 words.
Set `url: null` if there isn’t a public product link. Show the concrete step you took in the write-up and cover.
When there is a link, replace null with it and add a dated update to the same project. Only set `action` with a link.
`hours` is the cumulative unpaid time on the project, not a one-day limit.

## Before choosing, writing or posting anything

Read `~/100d/misc/100-days-notes/AGENTS.md` on Sean's Mac. It's a private repo with how days are written, found and measured.
This repo is public: it holds the site and what readers see. Plans, drafts and names of people stay out of it, including out of commit messages.

## Where a day's business lives

- Start where buyers already are, such as a marketplace listing.
- If it needs a page, use a folder here (`src/pages/tools/<slug>.astro`). Use a subdomain if it has logins, payments or other people's content.
- Buy a domain once a stranger has paid, then redirect the old address to it.
- A weak page is weak on any domain, so don't use a separate one to hide it. Google also warns against spreading mass-made pages over many sites.
- Link back from the product with a small "Day N of 100 Days of Slop" to its page here. Brand name only, and `rel="nofollow"` if it's in a footer on every page.

## Page wording and extra fields

Before launch, say who might pay and for what. A free app funded by ads qualifies; say if the ads are only planned. Link to the repo only if that’s how someone actually uses the product. Write the prediction and its actual timestamp together. The headline is a question, the same one the video asks. **Read `writing.md` and `voice.md` in the private notes before writing a page, a title or a post.** Optional frontmatter fields: `where` (primary channel buyers find it; three days sharing a channel get `/through/<channel>/`), `channels` (up to 6 additional channels for multi-channel launches), `tier` (`shipped`, `signal`, `traction`, `contender`, `breakout`), `mrrCents` (monthly recurring revenue in cents), `preStagedDays` (transparent count of days pre-staged before launch), `video` (YouTube episode link or ID, rendered as a click-to-play facade), `pitchedBy` (`{ name, url? }`, crediting a reader whose idea you built), and `aiGuess` (`{ by, chance, text, at }`: what one AI expected, asked before launch). `guess` can also carry `chance`, out of 100, that it earns anything in 30 days, so the guesses can be scored at the end.

Number the project by the day’s main start, not when it goes on sale. A running print or an app in review counts.
`publishedAt` dates the write-up. Don’t backdate it or promise an exact time for the next one.

Costs that belong to no single day (domain, email tool, AI bills) go in the `000-day-zero` folder. They count in every total. The push deploys it (see `DEPLOY.md`);
`gh run watch` follows the deploy. A draft leaves no trace on the site.

Adding a folder is the whole job. The home page, the board of 100 squares, the list of days, the feed,
the sitemap, the share image and the previous day's "next" link all update themselves.

Leave `outcome` out until there is a result. The day then shows as "no result yet" (a grey square marked "waiting") instead
of as a loss. Add it, with the time, when you know; keep later news dated. A usage result with no money entries still has no financial result. Only recorded income and costs that balance count as breaking even.

## Record money

    pnpm ledger 019-sticker-club spent 11.50 "Stamps and stickers" --category inventory
    pnpm ledger 019-sticker-club earned 7 "Two tips" --source manual --ref day19-tips-01

`--ref` is a stable, non-sensitive bookkeeping label; with it the command is safe to run twice. The source repo is public: don’t enter customer details or private payment references. `--at <ISO date>` records a past entry.

Record ad income once when the amount is finalized, not as an estimate or again at payout. Amounts are always positive. Record a sale at the full price and the platform's fee as a separate
`spent` entry. A refund is a `spent` entry with a note that starts "Refund:".

Use a different `--ref` for every money event. A fee is its own event: `--ref order-77-fee`, not the
sale's `order-77`. Reusing a ref with a different amount is refused.

## Record other numbers

    pnpm metric 019-sticker-club "Installs" 41 --source chrome-store

Record the new total each time you look; never edit an old reading.

## Addresses and data

- `/19` (301 permanent) and `/today` (302, `Cache-Control: no-store`) redirect to the day's page (written to `dist/_redirects` at build time).
- `/pitch/` invites readers to pitch future days via Reddit, X, or email.
- `/data.json`, `/llms.txt`, and `/projects/<folder>.md` expose machine-readable data and Markdown twins for scripts and coding agents (all carry `X-Robots-Tag: noindex`). Bookkeeping refs are left out. `daysStarted` counts published project write-ups; `daysShipped` is the legacy name for that same count. `updatedAt` is the latest recorded activity, or null if there is none.
- `/solo-businesses/` is a guessing game and table of what US businesses with no employees take in. New Census data comes out each year: rebuild `src/data/solo-businesses.json` with `scripts/solo-businesses.ts`.
- `/second-try/` is a game and table of launches posted twice to Hacker News. Counted once; it needs no updating.
- `/updates/` lists every update, newest first.
- The feed carries the newest 30 items in full; it is what the email service sends.

## Writing style

The site is written by one person, in the first person, plainly.

- `title` is the thing's name: "The Bagel Vase". `summary` says what it is and what happened in one
  or two ordinary sentences: "I printed a vase shaped like a bagel and listed six of them on Etsy
  for $24 each. Four sold."
- Say it the way you would tell a friend. No slogans, no punchy two-fragment lines ("20 restaurants.
  Zero replies."), no hype, no lessons-learned voice.
- Say the unflattering number plainly. Do not dress up a loss.
- Each day's thing is a "business" in headlines and intros ("a new business every day"), not an "idea" or a
  "business project". "Side hustle" is the word people search, so it goes in the title and heading of pages that add days
  up (`/projects/`, and links to it). Those pages say once that a side hustle is a small business, then use "business". The about page admits once that the word is a stretch; don't repeat that elsewhere.
- Never explain that "slop" is a joke or apologise for the name or the challenge. No em dashes in copy a reader sees.
- Never invent a number, a sale or a quote. If it is not in the ledger or did not happen, it does
  not go on the site.

## Commands

| Command | What it does |
|---|---|
| `pnpm dev` | The site with the real content, live-reloading. |
| `pnpm dev:sample` | The same with the 12 sample projects from `tests/fixtures/projects`, to see a full site. The samples span the kinds of thing the site covers; keep it that way. |
| `pnpm build` | Type-checks, builds to `dist/`, then checks the built pages (`scripts/check-dist.ts`). Run before every push. |
| `pnpm preview` | Serves `dist/` at http://localhost:8787 the way Cloudflare does. |
| `pnpm test` | Everything: broken content must fail the build, then the real site, a one-day site and the sample site are opened on a phone and a desktop in Chrome. Run after any change to layout, components or scripts. Screenshots land in `shots/`; look at them. |
| `pnpm check:live` | Checks the deployed site: domain, redirects, headers, sitemap pages, share image, and that the newest published day in this checkout is the one that is live. |
| `pnpm kit <folder>` | Prints the title, a tagged link for each place and a YouTube description for one day. |
| `pnpm readme` | Rewrites the list of days in `README.md`. `pnpm ship` runs it. |
| `pnpm look <folder>` | Pictures of a draft day on a phone and a desktop, and its share image, in `shots/`. Runs every publishing check in a temporary copy. |
| `pnpm due` | Lists the days whose day 7 or day 30 count is missing. |
| `pnpm portfolio` | What needs attention across every business: spend by category, tiers, WIP lanes, ad circuit breakers, and overdue checks. |
| `pnpm promote <staged-dir> ["Title"]` | Promotes a privately pre-staged business folder into the next numbered day with its historical ledger preserved. |
| `pnpm indexnow` | Tells Bing and the other IndexNow search engines which pages changed. The deploy runs it. |

## Where things are

| Path | What lives there |
|---|---|
| `src/lib/site.ts` | Site name, address, description, author, newsletter setting. |
| `src/styles/global.css` | Every colour and font. Change the look here, not page by page. The share images (`src/lib/og.ts`), the wordmark (`src/components/Wordmark.astro`), `theme-color` in `src/layouts/Base.astro` and `src/pages/site.webmanifest.ts` repeat a few of these hex values; change them together. The fonts themselves are declared in `astro.config.ts`. |
| `src/components/Board.astro` | The full 10-by-10 calendar sits directly under the homepage intro, even before day 1. Photos show for the row in play and the one before it; older rows fold to one line. Below 1280px unopened days show their numbers and published days show result marks. The latest headline links from the top of the calendar. |
| `src/content.config.ts` | The allowed fields in content files. |
| `src/lib/data.ts` | Loads projects, adds up money, formats dollars and dates. |
| `src/pages/` | One file per page type: home, day, update, list of days, list of updates, the rules (`about.astro`), 404, feed, sitemap, data, share images. |
| `src/components/` | Pieces shared between pages. |
| `src/lib/og.ts` | The share images (the picture a link shows in a chat or feed). |
| `scripts/` | `check-dist.ts`, `check-live.ts`, `indexnow.ts`, `test.ts`, `new-day.ts`, `ship.ts`, `ledger.ts`, `metric.ts`, `look.ts`, `due.ts`, `kit.ts`, `readme.ts`. Plain TypeScript run by Node. |
| `.github/workflows/deploy.yml` | Builds, checks and deploys every push to `main`. |
| `.github/workflows/test.yml` | Runs `pnpm test` when templates, styles, scripts or samples change. It does not block a deploy. |
| `tests/fixtures/projects/` | Made-up projects used only by `pnpm dev:sample` and `pnpm test`. |
| `wrangler.jsonc`, `public/_headers` | Cloudflare settings and response headers. |

## Rules

- Internal links end with a slash (`/projects/019-sticker-club/`). The build check enforces it.
- No client framework. Interactivity is a few lines of plain script inside the component that needs it,
  and the page must still work with JavaScript off.
- Sample projects never go in `src/content/projects/`. A build made from the samples carries a red
  banner and fails the check unless `ALLOW_SAMPLE=1` is set, which only the tests do.
- Do not loosen a check in `scripts/check-dist.ts` or `scripts/test.ts` to get a build through. Fix the cause.
- The author's full name appears only in the footer, the rules page and the structured data. Elsewhere it is "I'm Sean".
- Images in a write-up must be files in the project folder (`![alt](./photo.jpg)`). The security policy blocks images from other sites.
- After publishing, open the new page and its share image (`dist/og/<folder>.jpg`) and look at them.
- Dates in content files are ISO with an offset or `Z`. Pages show US Central time.
- TypeScript stays on 5.9: `astro check` does not support 7 yet.
- The email form appears when `newsletter` in `src/lib/site.ts` is set to the EmailOctopus form address (see `DEPLOY.md`).
  Until then there is no form: the button reads "Follow" and the dark block at the foot of every page shows the accounts and RSS.
- Small print is sentence case. No small capital-letter labels anywhere.
- A cover is cropped to a 124 x 58 tile on the board, from the top. Pick one that still reads at that size.
- "After costs" is the only name for money in minus money out. Do not add a second label for the same number.
