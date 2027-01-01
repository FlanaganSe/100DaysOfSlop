import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { CONTENT_DIR } from "./lib/site";

// One folder per project: <base>/018-bagel-vase/{index.md, ledger.json, cover.jpg, updates/*.md}
// The folder name is the project id everywhere, so nothing links by hand.
// CONTENT_DIR (src/lib/site.ts) can point the site at the sample projects in tests/fixtures.
const base = CONTENT_DIR;
const folder = ({ entry }: { entry: string }) => entry.split("/")[0]!;

const projects = defineCollection({
  loader: glob({ pattern: "*/index.md", base, generateId: folder }),
  schema: ({ image }) =>
    z.strictObject({
      // The project's name, as it appears in the index: "The Bagel Vase".
      title: z.string().min(3).max(40),
      // One or two plain sentences on what it is and what happened. Also the search and share description.
      summary: z.string().min(50).max(170),
      // What kind of business: "3D printing", "eBay resale", "Browser extension".
      type: z.string().min(2).max(24),
      // Primary channel where buyers find it: "Etsy", "Google Ads", "the Chrome Web Store". Reuse the same words each time:
      // three days with the same channel get a page of their own at /through/<channel>/.
      where: z.string().min(2).max(24).optional(),
      // Additional acquisition channels for multi-channel launches (e.g. ["Google Ads", "YouTube", "Newsletter"]).
      channels: z.array(z.string().min(2).max(24)).max(6).optional(),
      // Graduation tier beyond "$1": shipped -> signal -> traction -> contender ($500+/mo) -> breakout ($2k+/mo).
      tier: z.enum(["shipped", "signal", "traction", "contender", "breakout"]).optional(),
      // Optional recurring monthly revenue in whole US cents for subscription/recurring businesses.
      mrrCents: z.number().int().nonnegative().optional(),
      // Transparent disclosure when research, domain registration or physical inventory started before the launch day.
      preStagedDays: z.number().int().positive().optional(),
      // Set by `pnpm ship` when the day goes live. A draft has none.
      publishedAt: z.coerce.date().optional(),
      status: z.enum(["running", "ended"]).default("running"),
      cover: z.strictObject({ src: image(), alt: z.string().min(10), caption: z.string().max(80).optional() }).optional(),
      // Where someone can try it. Set null deliberately when there is no public product link yet.
      url: z.url().nullable().optional(),
      // What the link does, as a button: "Install the extension", "See the Etsy listing".
      action: z.string().min(4).max(32).optional(),
      // The search and share title when the name alone says nothing: "I tried selling a 3D-printed vase on Etsy".
      headline: z.string().min(20).max(64).optional(),
      // Unpaid hours on this project so far, including work after its numbered day.
      hours: z.number().positive().optional(),
      // Optional YouTube episode URL or 11-character ID. Rendered via a click-to-load facade with zero page-load bloat.
      video: z.string().min(11).max(160).optional(),
      // Optional credit when a reader pitched this project idea.
      pitchedBy: z.strictObject({ name: z.string().min(2).max(40), url: z.url().optional() }).optional(),
      // Where people talked about it or where the code is: the Reddit thread, the video, the repo.
      links: z.array(z.strictObject({ label: z.string().min(2).max(28), url: z.url() })).max(4).optional(),
      // What I expected, written before it went out, and when I wrote it. Stays on the page for good.
      // `chance` is how likely, out of 100, that it earns anything in its first 30 days. It lets the guesses be scored at the end.
      guess: z.strictObject({ text: z.string().min(4).max(90), chance: z.number().int().min(0).max(100).optional(), at: z.coerce.date() }).optional(),
      // What one AI expected, asked the same way each day and before launch. `by` is the model's name.
      aiGuess: z.strictObject({ by: z.string().min(2).max(24), chance: z.number().int().min(0).max(100), text: z.string().min(4).max(110), at: z.coerce.date() }).optional(),
      // What actually happened, in the same plain terms as the guess. Leave it out until there is a result: the day shows as
      // "no result yet". Rewrite it as things change; `at` is when it was last true.
      outcome: z.strictObject({ text: z.string().min(4).max(90), at: z.coerce.date() }).optional(),
      // One sentence a reader could send a friend: "He built an app that nags your clients until they pay. Three people bought it."
      shareLine: z.string().min(20).max(120).optional(),
      // Where to argue about it: the Reddit thread for this day.
      discuss: z.url().optional(),
      draft: z.boolean().default(false),
    }),
});

const ledgers = defineCollection({
  loader: glob({ pattern: "*/ledger.json", base, generateId: folder }),
  schema: z.strictObject({
    entries: z.array(
      z.strictObject({
        at: z.coerce.date(),
        kind: z.enum(["earned", "spent"]),
        cents: z.number().int().positive(),
        note: z.string().min(3).max(60),
        // Where the number came from: "manual", "stripe", "ebay", "etsy".
        source: z.string().regex(/^[a-z0-9-]+$/).default("manual"),
        // Optional spend/revenue bucket for capital-allocation tracking.
        category: z.enum(["ads", "inventory", "compute", "infra", "production", "fees", "refund", "other"]).optional(),
        // Payment or order id. Must be unique within a project.
        ref: z.string().optional(),
      }),
    ),
  }),
});

const updates = defineCollection({
  loader: glob({ pattern: "*/updates/*.md", base, generateId: ({ entry }) => entry.replace(/\.md$/, "").replace("/updates/", "/") }),
  schema: z.strictObject({ at: z.coerce.date(), headline: z.string().min(10).max(90) }),
});

// Dated readings of anything that is not money: installs, views, units sold. One file per project,
// appended to like the ledger, so the page shows the latest value and the history is kept.
const metrics = defineCollection({
  loader: glob({ pattern: "*/metrics.json", base, generateId: folder }),
  schema: z.strictObject({
    readings: z.array(z.strictObject({ at: z.coerce.date(), label: z.string().min(2).max(18), value: z.number().nonnegative(), source: z.string().regex(/^[a-z0-9-]+$/).default("manual") })),
  }),
});

// What was said in the day's video, corrected by hand or by an agent. Shown folded under the write-up.
const transcripts = defineCollection({
  loader: glob({ pattern: "*/transcript.md", base, generateId: folder }),
  schema: z.strictObject({}),
});

export const collections = { projects, ledgers, updates, metrics, transcripts };
