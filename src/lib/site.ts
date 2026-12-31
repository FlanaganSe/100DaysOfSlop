// Everything site-wide lives here. Change a value once and every page, feed and share image follows.
export const SITE = {
  name: "100 Days of Slop",
  url: "https://100daysofslop.com",
  tagline: "A new business every day for 100 days.",
  description:
    "I’m Sean, a software engineer in Austin. I’m starting a new business every day for 100 days and posting my guess, the hours, what it cost and what it made.",
  totalDays: 100,
  author: "Sean Flanagan",
  email: "sean@defaultyes.com",
  location: "Austin, Texas",
  personalSite: "https://flanagansean.com/",
  linkedin: "https://www.linkedin.com/in/sean-flanagan-b25271b1/",
  github: "https://github.com/FlanaganSe",
  company: {
    name: "Default Yes",
    legalName: "Default Yes LLC",
    url: "https://defaultyes.com/",
  },
  timeZone: "America/Chicago",
  /** Proves to Bing Webmaster Tools that this site is Sean's. It is public by design. Removing it unverifies the site. */
  bingVerify: "79EF8D7FA6F26F98C6B59847A6C7231C",
  repo: "https://github.com/FlanaganSe/100DaysOfSlop",
  // The address the email sign-up form posts to (the EmailOctopus form address; see DEPLOY.md).
  // Leave empty and there is no form, only the follow links.
  newsletter: "https://eomail5.com/form/680dce02-f2b0-11f1-a543-ef1bea904a7a",
  // Where the daily posts go. Empty ones are left out everywhere.
  accounts: [
    { name: "X", url: "https://x.com/flanagse" },
    { name: "Threads", url: "https://www.threads.com/@100daysofslop" },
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
  analytics: process.env.UMAMI_ID ?? "bc9d199e-35cf-4346-a914-b63e65ae1dff",
} as const;

// The homepage and the about page make the same promise.
export const projectRules = [
  {
    name: "Something new every day.",
    text: "Live, waiting on app review or still on the printer. It all counts.",
  },
  {
    name: "It has to try to make money.",
    text: "Sales, ads, subscriptions, whatever fits.",
  },
  {
    name: "I guess first.",
    text: "So you can watch me be wrong.",
  },
  {
    name: "Everything stays up.",
    text: "The money, my hours and the flops.",
  },
];

// Stable cross-site @id anchors so every page reinforces the same Person / Organization / WebSite entity graph.
export const entityIds = (site: URL | undefined) => {
  const origin = (site ?? new URL(SITE.url)).origin;
  return {
    website: `${origin}/#website`,
    person: `${origin}/#sean`,
    organization: `${SITE.company.url}#organization`,
  };
};

export const personEntity = (site: URL | undefined, portraitUrl?: string) => {
  const ids = entityIds(site);
  const about = new URL("/about/", site ?? SITE.url).href;
  return {
    "@type": "Person",
    "@id": ids.person,
    name: SITE.author,
    jobTitle: "Software Engineer",
    url: about,
    email: `mailto:${SITE.email}`,
    ...(portraitUrl ? { image: portraitUrl } : {}),
    homeLocation: { "@type": "Place", name: SITE.location },
    worksFor: {
      "@type": "Organization",
      "@id": ids.organization,
      name: SITE.company.name,
      legalName: SITE.company.legalName,
      url: SITE.company.url,
    },
    sameAs: [
      SITE.personalSite,
      SITE.company.url,
      SITE.linkedin,
      SITE.github,
      ...SITE.accounts.map((acc) => acc.url),
    ],
  };
};

// Where the project folders live. `pnpm dev:sample` and the tests point this at tests/fixtures/projects.
const REAL_CONTENT = "./src/content/projects";
export const CONTENT_DIR = process.env.CONTENT_DIR ?? REAL_CONTENT;
export const IS_SAMPLE = CONTENT_DIR !== REAL_CONTENT;
