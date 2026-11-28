// Checks the deployed site over the network: `pnpm check:live`. Run by the deploy workflow after every
// deploy. It proves the things that only exist once Cloudflare is serving the files: the domain, the
// redirects, the response headers, and that search engines are allowed in.
import { SITE } from "../src/lib/site.ts";

const origin = SITE.url;
const host = new URL(origin).host;
let failed = 0;
const check = (name: string, pass: boolean, detail = "") => {
  if (!pass) failed++;
  console.log(`  ${pass ? "ok  " : "FAIL"}  ${name}${pass || !detail ? "" : `\n        ${detail}`}`);
};
const get = (url: string) => fetch(url, { redirect: "manual", headers: { "User-Agent": "check-live" } });

// A deploy takes a few seconds to reach every Cloudflare location.
let home = await get(`${origin}/`);
for (let i = 0; i < 10 && home.status !== 200; i++) {
  await new Promise((r) => setTimeout(r, 3000));
  home = await get(`${origin}/`);
}
const html = await home.text();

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

console.log(failed ? `\n${failed} check(s) failed` : "\nLive site OK");
process.exit(failed ? 1 : 0);
