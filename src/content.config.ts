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
      publishedAt: z.coerce.date(),
      // Any icon name from lucide.dev/icons.
      icon: z.string().regex(/^[a-z0-9-]+$/),
      status: z.enum(["running", "ended"]).default("running"),
      cover: z.strictObject({ src: image(), alt: z.string().min(10), caption: z.string().max(80).optional() }).optional(),
      // Where a reader can see or buy the thing.
      url: z.url().optional(),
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

export const collections = { projects, ledgers, updates };
