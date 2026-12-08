// Everything site-wide lives here. Change a value once and every page, feed and share image follows.
export const SITE = {
  name: "100 Days of Slop",
  url: "https://100daysofslop.com",
  tagline: "A new business idea every day for 100 days.",
  description:
    "I’m Sean, a software engineer in Austin. I’m starting one business project a day for 100 days. I post my guess, what it costs and what actually happens.",
  totalDays: 100,
  author: "Sean Flanagan",
  timeZone: "America/Chicago",
  repo: "https://github.com/FlanaganSe/100DaysOfSlop",
  // The address the email sign-up form posts to (the EmailOctopus form address; see DEPLOY.md).
  // Leave empty and there is no form, only the follow links.
  newsletter: "https://eomail5.com/form/680dce02-f2b0-11f1-a543-ef1bea904a7a",
  // Where the daily posts go. Empty ones are left out everywhere.
  accounts: [
    { name: "X", url: "https://x.com/flanagse" },
    { name: "YouTube", url: "https://www.youtube.com/channel/UC495ke3kYAtCGEYaE9SgtBQ" },
    { name: "Reddit", url: "https://www.reddit.com/r/100daysofslop/" },
  ],
  // Named on link previews on X.
  xHandle: "@flanagse",
  // The folder that holds what the experiment itself costs (domain, email tool, AI bills). It has a
  // ledger.json and no write-up, counts in every total, and is not one of the 100 days.
  overhead: "000-day-zero",
  // IndexNow key (public: it is also the name of a file in public/). Tells Bing and others a page changed.
  indexNow: "41dc0016a9443e925549bb257567b5c2",
  // Umami Cloud website id (public: it is in every page). Empty means no visitor script is added. Cloudflare Web Analytics stays on either way.
  analytics: process.env.UMAMI_ID ?? "28641582-0e2a-43b1-88eb-798e3ea0b671",
} as const;

// The homepage and the rules page make the same promise.
export const projectRules = [
  { name: "I start one project a day.", text: "A print running overnight counts. So does an app I’ve submitted for review." },
  { name: "I write down my guess first.", text: "That way you can see what I thought would happen, even when I’m wrong." },
  { name: "I count the money and the hours.", text: "I show what came in, what I spent and how much unpaid time I put in." },
  { name: "The flops stay up.", text: "If something changes later, I add a dated note. You can still read the original guess." },
];

// Where the project folders live. `pnpm dev:sample` and the tests point this at tests/fixtures/projects.
const REAL_CONTENT = "./src/content/projects";
export const CONTENT_DIR = process.env.CONTENT_DIR ?? REAL_CONTENT;
export const IS_SAMPLE = CONTENT_DIR !== REAL_CONTENT;
