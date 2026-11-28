import type { APIContext } from "astro";
import { loadProjects, path } from "../lib/data";

// Written by hand so <lastmod> is the date a page's content really changed (a new ledger entry or
// update), which is the only kind Google uses. `pnpm check` fails if an indexable page is missing here.
export async function GET({ site }: APIContext) {
  const projects = await loadProjects();
  const latest = projects.reduce((d, p) => (p.modifiedAt > d ? p.modifiedAt : d), new Date(0));
  const url = (p: string, mod?: Date) => `<url><loc>${new URL(p, site)}</loc>${mod && +mod ? `<lastmod>${mod.toISOString()}</lastmod>` : ""}</url>`;
  const pages = [url("/", latest), ...(projects.length ? [url("/projects/", latest)] : []), url("/about/"), ...projects.map((p) => url(path(p), p.modifiedAt))];
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.join("\n")}\n</urlset>\n`, { headers: { "Content-Type": "application/xml" } });
}
