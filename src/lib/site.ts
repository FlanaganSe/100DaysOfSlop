// Everything site-wide lives here. Change a value once and every page, feed and share image follows.
export const SITE = {
  name: "100 Days of Slop",
  url: "https://100daysofslop.com",
  tagline: "One new business a day for 100 days.",
  description:
    "I'm starting a new business every day for 100 days: apps, 3D prints, eBay flips, cold emails. Each one gets a page with what it cost and what it made.",
  totalDays: 100,
  author: "Sean Flanagan",
  timeZone: "America/Chicago",
  repo: "https://github.com/FlanaganSe/100DaysOfSlop",
  // Buttondown username. Leave empty and the site offers the RSS feed instead of an email form.
  newsletter: "",
  // Where the daily posts go. Empty ones are left out everywhere.
  accounts: [
    { name: "X", handle: "@100daysofslop", url: "https://x.com/100daysofslop" },
    { name: "YouTube", handle: "@100daysofslop", url: "https://www.youtube.com/@100daysofslop" },
  ],
  // Umami website id. Empty means no visitor script is added. Cloudflare Web Analytics stays on either way.
  analytics: process.env.UMAMI_ID ?? "",
} as const;

// Where the project folders live. `pnpm dev:sample` and the tests point this at tests/fixtures/projects.
const REAL_CONTENT = "./src/content/projects";
export const CONTENT_DIR = process.env.CONTENT_DIR ?? REAL_CONTENT;
export const IS_SAMPLE = CONTENT_DIR !== REAL_CONTENT;
