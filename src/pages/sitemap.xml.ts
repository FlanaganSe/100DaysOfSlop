import type { APIContext } from "astro";
import { latestChange, loadOverhead, loadProjects, MIN_UPDATE_INDEX_WORDS, path, placePath, places, updatePath, words } from "../lib/data";

// Written by hand so <lastmod> is the date a page's content really changed (a new ledger entry,
// outcome, setup cost, or update), which is the only kind Google uses.
export async function GET({ site }: APIContext) {
  const [projects, overhead] = await Promise.all([loadProjects(), loadOverhead()]);
  const latest = projects.reduce((d, p) => (p.modifiedAt > d ? p.modifiedAt : d), overhead.asOf ?? new Date(0));
  const allNews = projects.flatMap((p) => p.updates.map((u) => ({ p, u })));
  const indexableNews = allNews.filter(({ u }) => words(u.body ?? "") >= MIN_UPDATE_INDEX_WORDS);
  const url = (p: string, mod?: Date) => `<url><loc>${new URL(p, site)}</loc>${mod && +mod ? `<lastmod>${mod.toISOString()}</lastmod>` : ""}</url>`;
  const pages = [
    url("/", latest),
    ...(projects.length ? [url("/projects/", latest)] : []),
    url("/about/", overhead.asOf),
    url("/pitch/"),
    url("/solo-businesses/"),
    url("/second-try/"),
    ...projects.map((p) => url(path(p), p.modifiedAt)),
    ...places(projects).map((x) => url(placePath(x.where), latestChange(x.days))),
    ...(allNews.length ? [url("/updates/", allNews.reduce((d, n) => (n.u.data.at > d ? n.u.data.at : d), new Date(0)))] : []),
    ...indexableNews.map(({ p, u }) => url(updatePath(p, u), u.data.at)),
  ];
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.join("\n")}\n</urlset>\n`, { headers: { "Content-Type": "application/xml" } });
}
