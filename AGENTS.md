# 100 Days of Slop

One new business a day for 100 days, each with a page showing what it cost and what it made.
Live at https://100daysofslop.com. This repo is the whole site.

It is a static Astro site served from Cloudflare as plain files. There is no database, no server code
and no client framework. Everything a reader sees comes from the folders in `src/content/projects/`.

## Publish a day

    pnpm new sticker-club "Sticker Club"

That creates `src/content/projects/NNN-sticker-club/index.md` for the next day number, marked as a
draft. The folder name is the day number and the page address, so never rename a published folder.

A project folder holds:

| File | What it is |
|---|---|
| `index.md` | Required. Front matter plus the write-up in Markdown. Fields and limits are in `src/content.config.ts`. |
| `ledger.json` | Optional. Every dollar in and out. Totals everywhere are added up from this file; never type a total by hand. |
| `cover.jpg` | Optional photo (`.png` and `.webp` work too). Reference it in `index.md` as `cover: { src: ./cover.jpg, alt: "..." }`. |
| `updates/YYYY-MM-DD-short-name.md` | Optional later news, one small file each, with `at` and `headline` in the front matter. Add news here; do not rewrite an old write-up. |

Then remove `draft: true`, run `pnpm build`, and push to `main`. The push deploys it (see `DEPLOY.md`);
`gh run watch` follows the deploy. A draft leaves no trace on the site.

Adding a folder is the whole job. The home page, the list of projects, the feed, the sitemap, the
share image and the previous day's "next" link all update themselves.

## Record money

    pnpm ledger 019-sticker-club spent 11.50 "Stamps and stickers"
    pnpm ledger 019-sticker-club earned 7 "Two tips" --source stripe --ref ch_123

`--ref` is the payment or order id; with it the command is safe to run twice. `--at <ISO date>`
records a past entry.

Amounts are always positive. Record a sale at the full price and the platform's fee as a separate
`spent` entry. A refund is a `spent` entry with a note that starts "Refund:".

## Writing style

The site is written by one person, in the first person, plainly.

- `title` is the thing's name: "The Bagel Vase". `summary` says what it is and what happened in one
  or two ordinary sentences: "I printed a vase shaped like a bagel and listed six of them on Etsy
  for $24 each. Four sold."
- Say it the way you would tell a friend. No slogans, no punchy two-fragment lines ("20 restaurants.
  Zero replies."), no hype, no lessons-learned voice.
- Say the unflattering number plainly. Do not dress up a loss.
- Never invent a number, a sale or a quote. If it is not in the ledger or did not happen, it does
  not go on the site.

## Commands

| Command | What it does |
|---|---|
| `pnpm dev` | The site with the real content, live-reloading. |
| `pnpm dev:sample` | The same with the 12 sample projects from `tests/fixtures/projects`, to see a full site. |
| `pnpm build` | Type-checks, builds to `dist/`, then checks the built pages (`scripts/check-dist.ts`). Run before every push. |
| `pnpm preview` | Serves `dist/` at http://localhost:8787 the way Cloudflare does. |
| `pnpm test` | Everything: broken content must fail the build, then both the real and the sample site are opened on a phone and a desktop in Chrome. Run after any change to layout, components or scripts. Screenshots land in `shots/`; look at them. |
| `pnpm check:live` | Checks the deployed site: domain, redirects, headers, sitemap pages, share image. |

## Where things are

| Path | What lives there |
|---|---|
| `src/lib/site.ts` | Site name, address, description, author, newsletter setting. |
| `src/styles/global.css` | Every colour and font. Change the look here, not page by page. The share images (`src/lib/og.ts`), the wordmark (`src/components/Wordmark.astro`), `theme-color` in `src/layouts/Base.astro` and `src/pages/site.webmanifest.ts` repeat a few of these hex values; change them together. |
| `src/content.config.ts` | The allowed fields in content files. |
| `src/lib/data.ts` | Loads projects, adds up money, formats dollars and dates. |
| `src/pages/` | One file per page type: home, project, list of projects, about, 404, feed, sitemap, share images. |
| `src/components/` | Pieces shared between pages. |
| `src/lib/og.ts` | The share images (the picture a link shows in a chat or feed). |
| `scripts/` | `check-dist.ts`, `check-live.ts`, `test.ts`, `new-day.ts`, `ledger.ts`. Plain TypeScript run by Node. |
| `.github/workflows/deploy.yml` | Builds, checks and deploys every push to `main`. |
| `tests/fixtures/projects/` | Made-up projects used only by `pnpm dev:sample` and `pnpm test`. |
| `wrangler.jsonc`, `public/_headers` | Cloudflare settings and response headers. |

## Rules

- Internal links end with a slash (`/projects/019-sticker-club/`). The build check enforces it.
- No client framework. Interactivity is a few lines of plain script inside the component that needs it,
  and the page must still work with JavaScript off.
- Sample projects never go in `src/content/projects/`. A build made from the samples carries a red
  banner and fails the check unless `ALLOW_SAMPLE=1` is set, which only the tests do.
- Do not loosen a check in `scripts/check-dist.ts` or `scripts/test.ts` to get a build through. Fix the cause.
- The author's name appears only in the footer, the about page and the structured data.
- Images in a write-up must be files in the project folder (`![alt](./photo.jpg)`). The security policy blocks images from other sites.
- After publishing, open the new page and its share image (`dist/og/<folder>.jpg`) and look at them.
- Dates in content files are ISO with an offset or `Z`. Pages show US Central time.
- TypeScript stays on 5.9: `astro check` does not support 7 yet.
- The email form appears when `newsletter` in `src/lib/site.ts` is set to a Buttondown username.
  Until then the button reads "Follow along" and points at the RSS section of the about page.
