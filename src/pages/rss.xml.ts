import rss from "@astrojs/rss";
import type { APIContext } from "astro";
import { loadProjects, path, usd } from "../lib/data";
import { SITE } from "../lib/site";

export async function GET(context: APIContext) {
  const projects = await loadProjects();
  // Full addresses: @astrojs/rss otherwise puts the trailing slash after a #fragment.
  const abs = (p: string) => new URL(p, context.site).href;
  const items = projects.flatMap((p) => [
    { title: `Day ${p.day}: ${p.data.title}`, description: `${p.data.summary} Net so far: ${usd(p.money.net, true)}.`, pubDate: p.data.publishedAt, link: abs(path(p)) },
    ...p.updates.map((u) => ({ title: `Day ${p.day} update: ${u.data.headline}`, description: `An update on ${p.data.title}.`, pubDate: u.data.at, link: abs(`${path(p)}#${u.id.split("/")[1]}`) })),
  ]);
  items.sort((a, b) => +b.pubDate - +a.pubDate);
  return rss({
    title: SITE.name,
    description: SITE.description,
    site: abs("/"),
    items,
    trailingSlash: false,
    customData: `<language>en-us</language><atom:link href="${abs("/rss.xml")}" rel="self" type="application/rss+xml"/>`,
    xmlns: { atom: "http://www.w3.org/2005/Atom" },
  });
}
