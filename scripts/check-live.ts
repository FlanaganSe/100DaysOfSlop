// Checks the deployed site over the network: `pnpm check:live`. Run by the deploy workflow after every
// deploy. It proves the things that only exist once Cloudflare is serving the files: the domain, the
// redirects, the response headers, and that search engines are allowed in.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { CONTENT_DIR, SITE } from "../src/lib/site.ts";

const origin = SITE.url;
const host = new URL(origin).host;
let failed = 0;
const check = (name: string, pass: boolean, detail = "") => {
  if (!pass) failed++;
  console.log(`  ${pass ? "ok  " : "FAIL"}  ${name}${pass || !detail ? "" : `\n        ${detail}`}`);
};
const get = (url: string) => fetch(url, { redirect: "manual", headers: { "User-Agent": "check-live" } });

// The newest published day in this checkout. It must be the newest day on the site too: a deploy that
// left yesterday's site up would pass every other check here.
const projects = existsSync(CONTENT_DIR) ? readdirSync(CONTENT_DIR).filter((f) => /^\d{3}-/.test(f) && !f.startsWith("000-") && existsSync(`${CONTENT_DIR}/${f}/index.md`) && !/^draft:\s*true\s*$/m.test(readFileSync(`${CONTENT_DIR}/${f}/index.md`, "utf8"))).sort() : [];
const newest = projects.at(-1);

// A deploy takes a few seconds to reach every Cloudflare location, so wait for the new front page.
let home = await get(`${origin}/`);
let html = await home.text();
for (let i = 0; i < 10 && (home.status !== 200 || (newest && !html.includes(`href="/projects/${newest}/"`))); i++) {
  await new Promise((r) => setTimeout(r, 3000));
  home = await get(`${origin}/`);
  html = await home.text();
}


console.log(`Live site, ${origin}:`);
check("home page loads", home.status === 200, `status ${home.status}`);
check("home page is this site", html.includes(`<link rel="canonical" href="${origin}/">`), "canonical tag missing or wrong");
check("search engines are allowed", !home.headers.has("x-robots-tag") && !/<meta name="robots" content="noindex"/.test(html), `x-robots-tag: ${home.headers.get("x-robots-tag")}`);
for (const h of ["x-content-type-options", "referrer-policy", "x-frame-options", "permissions-policy"]) check(`header ${h}`, home.headers.has(h));

const expectRedirect = async (from: string, to: string, status: number[]) => {
  const r = await get(from);
  check(`${from} goes to ${to}`, status.includes(r.status) && r.headers.get("location") === to, `status ${r.status}, location ${r.headers.get("location")}`);
};
await expectRedirect(`http://${host}/`, `${origin}/`, [301, 308]);
await expectRedirect(`https://www.${host}/about/`, `${origin}/about/`, [301, 308]);
await expectRedirect(`${origin}/about`, "/about/", [301, 307, 308]);

check("a missing page is a 404", (await get(`${origin}/no-such-page/`)).status === 404);
const robots = await (await get(`${origin}/robots.txt`)).text();
check("robots.txt lists the sitemap", robots.includes(`Sitemap: ${origin}/sitemap.xml`) && !/Disallow: \/\s*$/m.test(robots), robots.slice(0, 200));

const sitemap = await (await get(`${origin}/sitemap.xml`)).text();
const pages = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1] ?? "");
check("sitemap has pages", pages.length > 0);
const bad: string[] = [];
for (const p of pages) {
  const r = await get(p);
  if (r.status !== 200) bad.push(`${r.status} ${p}`);
}
check(`all ${pages.length} sitemap pages load`, bad.length === 0, bad.join("\n        "));

const og = /<meta property="og:image" content="([^"]+)"/.exec(html)?.[1] ?? "";
const image = og ? await get(og) : undefined;
check("share image loads", image?.status === 200 && image.headers.get("content-type") === "image/jpeg", `${og} ${image?.status}`);
check("feed loads", (await get(`${origin}/rss.xml`)).status === 200);

const data = await get(`${origin}/data.json`);
check("data.json loads and is kept out of search", data.status === 200 && data.headers.get("x-robots-tag") === "noindex", `status ${data.status}, x-robots-tag: ${data.headers.get("x-robots-tag")}`);
const llms = await get(`${origin}/llms.txt`);
check("llms.txt loads and is kept out of search", llms.status === 200 && llms.headers.get("x-robots-tag") === "noindex", `status ${llms.status}, x-robots-tag: ${llms.headers.get("x-robots-tag")}`);

if (SITE.analytics) {
  const umami = await fetch("https://gateway.umami.is/api/send", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: origin, Referer: `${origin}/`, "User-Agent": "Mozilla/5.0 check-live" },
    body: JSON.stringify({ type: "event", payload: { website: SITE.analytics, hostname: host, screen: "1280x900", language: "en-US", title: "check-live", url: "/?check_live=1", referrer: "" } }),
  });
  check("Umami accepts events for SITE.analytics", umami.status === 200, `status ${umami.status}`);
}

if (newest) {
  const day = Number(newest.slice(0, 3));
  const todayRes = await get(`${origin}/today`);
  check(`${origin}/today goes to /projects/${newest}/ (302, no-store)`, todayRes.status === 302 && todayRes.headers.get("location") === `/projects/${newest}/` && /no-store/i.test(todayRes.headers.get("cache-control") ?? ""), `status ${todayRes.status}, location ${todayRes.headers.get("location")}, cache-control ${todayRes.headers.get("cache-control")}`);
  await expectRedirect(`${origin}/${day}`, `/projects/${newest}/`, [301]);
  const md = await get(`${origin}/projects/${newest}.md`);
  check(`day ${day} Markdown twin loads with noindex`, md.status === 200 && md.headers.get("x-robots-tag") === "noindex", `status ${md.status}, x-robots-tag: ${md.headers.get("x-robots-tag")}`);
  const page = await get(`${origin}/projects/${newest}/`);
  const body = await page.text();
  check(`day ${day} is live`, page.status === 200 && body.includes(`<link rel="canonical" href="${origin}/projects/${newest}/">`), `status ${page.status}`);
  const card = /<meta property="og:image" content="([^"]+)"/.exec(body)?.[1] ?? "";
  const pic = card ? await get(card) : undefined;
  check(`day ${day} has its share image`, pic?.status === 200 && pic.headers.get("content-type") === "image/jpeg", `${card} ${pic?.status}`);
  check(`the front page leads with day ${day}`, html.includes(`href="/projects/${newest}/"`), "no link to it on the front page");
  check(`the feed has day ${day}`, (await (await get(`${origin}/rss.xml`)).text()).includes(`${origin}/projects/${newest}/`), "not in rss.xml");
} else console.log("  --    no published day in this checkout, so the newest-day checks were skipped");

console.log(failed ? `\n${failed} check(s) failed` : "\nLive site OK");
process.exit(failed ? 1 : 0);
