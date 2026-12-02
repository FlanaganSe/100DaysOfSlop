import { readdirSync } from "node:fs";
import type { APIRoute, GetStaticPaths } from "astro";
import { loadProjects, net, short, slug, type Project } from "../../lib/data";
import { renderDayCard, renderSiteCard } from "../../lib/og";
import { CONTENT_DIR, SITE } from "../../lib/site";

// One share image per project, plus /og/home.jpg for every other page.
export const getStaticPaths: GetStaticPaths = async () => {
  const projects = await loadProjects();
  return [{ params: { id: "home" }, props: { count: projects[0]?.day ?? 0 } }, ...projects.map((p) => ({ params: { id: p.id }, props: { p } })),
    // An update gets its own card, so a shared update shows what changed.
    ...projects.flatMap((p) => p.updates.map((u) => ({ params: { id: `${p.id}--${slug(u)}` }, props: { p, news: { headline: u.data.headline, at: short(u.data.at) } } }))),
  ];
};

// The share image is built from the original photo beside index.md, which must be named cover.<ext>.
function coverFile(id: string) {
  const dir = `${CONTENT_DIR}/${id}`;
  const name = readdirSync(dir).find((f) => /^cover\.(jpe?g|png|webp)$/.test(f));
  if (!name) throw new Error(`[content] ${id}: the cover image must be named cover.jpg, cover.png or cover.webp`);
  return `${dir}/${name}`;
}

const lower = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

export const GET: APIRoute = async ({ props }) => {
  const p = props.p as Project | undefined;
  const count = props.count as number | undefined;
  const news = props.news as { headline: string; at: string } | undefined;
  const jpeg = p
    ? await renderDayCard({
        label: news ? `Day ${p.day}, news from ${news.at}` : `Day ${p.day} of ${SITE.totalDays}`,
        headline: news ? news.headline : (p.data.headline ?? p.data.title),
        quiet: news ? p.data.title : `I guessed ${/^I\b/.test(p.data.guess!.text) ? p.data.guess!.text : lower(p.data.guess!.text)}`,
        loud: news ? undefined : (p.data.outcome?.text ?? "No result yet."),
        net: p.money.entries.length ? net(p.money.net) : "—",
        netTone: p.money.net > 0 ? "profit" : p.money.net < 0 ? "loss" : "muted",
        coverPath: coverFile(p.id),
      })
    : await renderSiteCard(count ? `Day ${count} of ${SITE.totalDays}` : undefined);
  return new Response(jpeg, { headers: { "Content-Type": "image/jpeg" } });
};
