// Checks the built site in dist/, not the source: every rule here is something a reader, a search
// engine or a link preview would hit. Run by `pnpm build`. Fix the cause; never loosen a rule to pass.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { SITE } from "../src/lib/site.ts";

const DIST = process.env.DIST ?? "dist";
const ORIGIN = SITE.url;
const sampleAllowed = process.env.ALLOW_SAMPLE === "1";
const errors: string[] = [];
const err = (file: string, msg: string) => errors.push(`${file}: ${msg}`);

const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
const all = (text: string, re: RegExp) => [...text.matchAll(re)].map((m) => m[1] ?? "");
const exists = (path: string) => {
  const p = join(DIST, decodeURIComponent(path.split(/[?#]/)[0] ?? ""));
  return existsSync(p) && (statSync(p).isFile() || existsSync(join(p, "index.html")));
};

const files = walk(DIST);
const pages = files.filter((f) => f.endsWith(".html"));
const urlOf = (f: string) => "/" + f.slice(DIST.length + 1).replace(/index\.html$/, "");
const read = (f: string) => readFileSync(f, "utf8");

for (const f of ["robots.txt", "rss.xml", "sitemap.xml", "llms.txt", "_headers", "404.html", "favicon.ico", "og/home.jpg", "og/about.jpg", "og/pitch.jpg", "og/solo-businesses.jpg", "og/second-try.jpg"]) if (!existsSync(join(DIST, f))) err(DIST, `${f} is missing`);
if (!existsSync(join(DIST, `${SITE.indexNow}.txt`)) || read(join(DIST, `${SITE.indexNow}.txt`)).trim() !== SITE.indexNow) err(DIST, "the IndexNow key file is missing or does not match indexNow in src/lib/site.ts");
if (errors.length) fail();

const sitemap = new Set(all(read(join(DIST, "sitemap.xml")), /<loc>([^<]+)<\/loc>/g));
const projectIndex = existsSync(join(DIST, "projects/index.html")) ? new Set(all(read(join(DIST, "projects/index.html")), /href="(\/projects\/[^"]+)"/g)) : new Set<string>();
const updateIndex = existsSync(join(DIST, "updates/index.html")) ? new Set(all(read(join(DIST, "updates/index.html")), /href="(\/projects\/[^"]+)"/g)) : new Set<string>();
const titles = new Map<string, string>();
const descriptions = new Map<string, string>();

for (const file of pages) {
  const html = read(file);
  const url = urlOf(file);
  const is404 = url === "/404.html";

  const title = all(html, /<title>([^<]*)<\/title>/g);
  if (title.length !== 1 || !title[0]) err(file, "needs exactly one <title>");
  else if (title[0].length > 75) err(file, `<title> is ${title[0].length} characters (limit 75): ${title[0]}`);
  else if (titles.has(title[0])) err(file, `same <title> as ${titles.get(title[0])}`);
  else titles.set(title[0], file);

  const desc = all(html, /<meta name="description" content="([^"]*)"/g);
  const d = desc[0] ?? "";
  if (!is404 && (desc.length !== 1 || d.length < 50 || d.length > 200)) err(file, `description must be 50-200 characters (got ${d.length})`);
  else if (descriptions.has(d)) err(file, `same description as ${descriptions.get(d)}`);
  else descriptions.set(d, file);

  if (all(html, /<h1[\s>]([\s\S]*?)<\/h1>/g).length !== 1) err(file, "needs exactly one <h1>");
  if (!/<html lang="en"/.test(html)) err(file, 'needs <html lang="en">');
  if (!/<meta http-equiv="content-security-policy"/i.test(html)) err(file, "has no content security policy");

  const canonical = all(html, /<link rel="canonical" href="([^"]*)"/g);
  if (canonical.length !== 1) err(file, "needs exactly one canonical");
  else if (!is404 && canonical[0] !== ORIGIN + url) err(file, `canonical is ${canonical[0]}, expected ${ORIGIN + url}`);

  const noindex = /<meta name="robots" content="noindex"/.test(html);
  if (!noindex && !sitemap.has(ORIGIN + url)) err(file, "indexable page missing from the sitemap");
  if (noindex && sitemap.has(ORIGIN + url)) err(file, "noindex page is in the sitemap");

  const og = all(html, /<meta property="og:image" content="([^"]*)"/g);
  if (og.length !== 1 || !og[0]?.startsWith(ORIGIN + "/")) err(file, "needs one absolute og:image");
  else if (!exists(og[0].slice(ORIGIN.length))) err(file, `og:image file missing: ${og[0]}`);

  for (const block of all(html, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      JSON.parse(block);
    } catch {
      err(file, "invalid JSON-LD");
    }
  }
  for (const img of html.match(/<img\b[^>]*>/g) ?? []) {
    if (!/\balt="/.test(img)) err(file, `img without alt: ${img.slice(0, 80)}`);
    if (!/\bwidth="/.test(img) || !/\bheight="/.test(img)) err(file, `img without width/height: ${img.slice(0, 80)}`);
  }
  const refs = [...all(html, /\shref="([^"]*)"/g), ...all(html, /\ssrc="([^"]*)"/g), ...all(html, /srcset="([^"]*)"/g).flatMap((s) => s.split(",").map((p) => p.trim().split(" ")[0] ?? ""))];
  for (const ref of refs) {
    if (!ref.startsWith("/") || ref.startsWith("//")) continue;
    if (!exists(ref)) err(file, `broken internal link: ${ref}`);
    const path = ref.split(/[?#]/)[0] ?? "";
    if (!path.endsWith("/") && !/\.[a-z0-9]+$/i.test(path)) err(file, `internal link without trailing slash: ${ref}`);
  }
  if (/\bTODO\b/.test(html)) err(file, "a TODO placeholder is still on the page");
  if (/data-sample/.test(html) && !sampleAllowed) err(file, "built from the sample projects (CONTENT_DIR is set); the real site must build from src/content/projects");
  const depth = url.split("/").filter(Boolean).length;
  if (url.startsWith("/projects/") && depth === 2) {
    if (!projectIndex.has(url)) err(file, "project page is not linked from /projects/");
    const md = `${url.replace(/\/$/, "")}.md`;
    if (!exists(md)) err(file, `missing Markdown twin: ${md}`);
  }
  if (url.startsWith("/projects/") && depth === 3 && !updateIndex.has(url)) err(file, "update page is not linked from /updates/");
  if (!noindex && !/<meta name="robots" content="max-image-preview:large"/.test(html)) err(file, "indexable page must allow large image previews (max-image-preview:large)");
  // The date a reader sees and the date search engines are told must be the same one.
  const published = all(html, /<meta property="article:published_time" content="([^"]*)"/g)[0];
  if (published && !html.includes(`<time datetime="${published}"`)) err(file, "article:published_time has no matching visible <time>");
}

for (const loc of sitemap) if (!loc.startsWith(ORIGIN + "/") || !exists(loc.slice(ORIGIN.length))) err("sitemap.xml", `lists a page that was not built: ${loc}`);
for (const link of all(read(join(DIST, "rss.xml")), /<link>([^<]+)<\/link>/g)) if (link !== ORIGIN && link !== ORIGIN + "/" && (!link.startsWith(ORIGIN + "/") || !exists(link.slice(ORIGIN.length)))) err("rss.xml", `links to a page that was not built: ${link}`);

// The feed is what the email service sends, so every item must carry its write-up with complete addresses.
{
  const feed = read(join(DIST, "rss.xml"));
  const items = feed.split("<item>").slice(1);
  for (const item of items) {
    const title = /<title>([^<]*)/.exec(item)?.[1] ?? "?";
    const body = /<content:encoded>([\s\S]*?)<\/content:encoded>/.exec(item)?.[1] ?? "";
    if (body.length < 100) err("rss.xml", `item "${title}" has no full text`);
    if (/(href|src)=(&quot;|"|&#34;)\/(?!\/)/.test(body)) err("rss.xml", `item "${title}" has an address that is not complete (starts with /)`);
    if (/__ASTRO_IMAGE_/.test(body)) err("rss.xml", `item "${title}" has an unprocessed image`);
  }
}
// The open data file must parse and agree with the pages.
if (!existsSync(join(DIST, "data.json"))) err(DIST, "data.json is missing");
else {
  const data = JSON.parse(read(join(DIST, "data.json"))) as { updatedAt: string | null; daysStarted: number; projects: { url: string; modifiedAt: string; netCents: number; earnedCents: number; spentCents: number }[]; totals: { netCents: number }; overhead: { netCents: number; ledger: { at: string }[] } };
  const recorded = [...data.projects.map((p) => p.modifiedAt), ...data.overhead.ledger.map((e) => e.at)];
  if (data.updatedAt !== (recorded.sort().at(-1) ?? null)) err("data.json", "updatedAt does not match the latest recorded activity, including setup costs");
  if (data.daysStarted !== data.projects.length) err("data.json", "daysStarted does not match the number of published projects");
  for (const p of data.projects) {
    if (!exists(p.url.slice(ORIGIN.length))) err("data.json", `lists a page that was not built: ${p.url}`);
    if (p.earnedCents - p.spentCents !== p.netCents) err("data.json", `net does not add up for ${p.url}`);
  }
  if (data.projects.reduce((s, p) => s + p.netCents, 0) + data.overhead.netCents !== data.totals.netCents) err("data.json", "total net does not add up");
  if (/"ref"/.test(read(join(DIST, "data.json")))) err("data.json", "payment references must not be published");
}
// Short addresses must point at pages that exist, with 301 for permanent day links and 302 for /today.
if (existsSync(join(DIST, "_redirects"))) for (const line of read(join(DIST, "_redirects")).split("\n").filter(Boolean)) {
  const [from, to, code] = line.split(" ");
  if (!to || !exists(to)) err("_redirects", `points at a page that was not built: ${line}`);
  if (from && /^\/\d+\/?$/.test(from) && code !== "301") err("_redirects", `day short link should be 301, got: ${line}`);
  if (from && /^\/today\/?$/.test(from) && code !== "302") err("_redirects", `/today redirect should be 302, got: ${line}`);
}
// Machine-readable files must carry X-Robots-Tag: noindex in _headers so Google does not index duplicates.
const headersFile = read(join(DIST, "_headers"));
for (const pathRule of ["/data.json", "/llms.txt", "/projects/*.md"]) {
  if (!headersFile.includes(pathRule)) err("_headers", `missing noindex header block for ${pathRule}`);
}

for (const f of files.filter((f) => f.startsWith(join(DIST, "og")))) {
  const kb = statSync(f).size / 1024;
  if (kb > 300) err(f, `share image is ${kb.toFixed(0)} KB (limit 300)`);
}
const js = files.filter((f) => f.endsWith(".js")).reduce((s, f) => s + statSync(f).size, 0);
if (js > 30 * 1024) err(DIST, `ships ${(js / 1024).toFixed(0)} KB of JavaScript files (budget 30 KB)`);

if (errors.length) fail();
console.log(`check-dist: ${pages.length} pages, ${sitemap.size} sitemap URLs, ${files.length} files OK`);

function fail(): never {
  console.error(`check-dist: ${errors.length} problem(s)\n` + errors.map((e) => "  - " + e).join("\n"));
  process.exit(1);
}
