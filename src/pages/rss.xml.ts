import rss from "@astrojs/rss";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { render, type CollectionEntry } from "astro:content";
import type { APIContext } from "astro";
import { loadProjects, net, path, updatePath, usd } from "../lib/data";
import { SITE } from "../lib/site";

// The feed carries each write-up in full. It is what feed readers show and what the email service sends,
// so a summary-only feed would mean nearly empty emails.
const FEED_ITEMS = 30;

export async function GET(context: APIContext) {
  const projects = await loadProjects();
  const abs = (p: string) => new URL(p, context.site).href;
  const container = await AstroContainer.create();
  // Addresses inside a feed must be complete: a reader in an email client has no site to resolve "/..." against.
  const html = async (entry: CollectionEntry<"projects"> | CollectionEntry<"updates">) =>
    (await container.renderToString((await render(entry)).Content)).replace(/^<!DOCTYPE html>/i, "").replace(/\b(href|src)="\//g, `$1="${abs("/")}`).replace(/\bsrcset="[^"]*"/g, "");
  const items = (
    await Promise.all(
      projects.map(async (p) => {
        const balance = p.money.entries.length ? `${net(p.money.net)} after costs so far.` : "No income or costs recorded.";
        const money = `<p><strong>${balance}</strong> ${p.money.entries.length ? `I’ve recorded ${usd(p.money.earned)} made and ${usd(p.money.spent)} spent. ` : ""}<a href="${abs(path(p))}">The live page has the current numbers</a>.</p>`;
        const guess = `<p>My guess: ${p.data.guess!.text}<br><strong>So far: ${p.data.outcome?.text ?? "No result yet."}</strong></p>`;
        const link = p.data.url ? `<p><a href="${p.data.url}">${p.data.action ?? "Visit the project"}</a></p>` : "";
        return [
          { title: `Day ${p.day}: ${p.data.headline ?? p.data.title}`, description: `${p.data.summary} ${balance}`, content: `<p>${p.data.summary}</p>${link}${guess}${await html(p as unknown as CollectionEntry<"projects">)}${money}`, pubDate: p.data.publishedAt, link: abs(path(p)) },
          ...(await Promise.all(p.updates.map(async (u) => ({ title: `Day ${p.day} update: ${u.data.headline}`, description: `An update on ${p.data.title}.`, content: `${await html(u)}<p>From <a href="${abs(path(p))}">day ${p.day}, ${p.data.title}</a>.</p>`, pubDate: u.data.at, link: abs(updatePath(p, u)) })))),
        ];
      }),
    )
  ).flat();
  items.sort((a, b) => +b.pubDate - +a.pubDate);
  // Newest 30 only. With every write-up in full, 100 days and their updates would be a half-megabyte feed
  // that every reader re-downloads; older days stay reachable from the site.
  items.length = Math.min(items.length, FEED_ITEMS);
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
