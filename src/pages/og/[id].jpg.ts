import { readdirSync } from "node:fs";
import type { APIRoute, GetStaticPaths } from "astro";
import { loadOverhead, loadProjects, net, result, short, slug, totals, type Project } from "../../lib/data";
import { renderDayCard, renderPageCard, renderSiteCard, type CellTone } from "../../lib/og";
import { CONTENT_DIR, SITE } from "../../lib/site";

// One share image per project, per update, plus home, about, and pitch cards.
export const getStaticPaths: GetStaticPaths = async () => {
  const [projects, overhead] = await Promise.all([loadProjects(), loadOverhead()]);
  const sum = totals(projects, overhead);
  const byDay = new Map(projects.map((p) => [p.day, p]));
  const latest = projects[0]?.day ?? 0;
  const next = latest < SITE.totalDays ? latest + 1 : 0;
  const cells: CellTone[] = Array.from({ length: SITE.totalDays }, (_, i) => {
    const d = i + 1;
    const p = byDay.get(d);
    if (p) return result(p);
    return d === next ? "next" : "empty";
  });
  return [
    {
      params: { id: "home" },
      props: {
        siteCard: {
          progress: latest ? `Day ${latest} of ${SITE.totalDays}` : "Before day 1",
          net: net(sum.net),
          netTone: sum.net > 0 ? "profit" : sum.net < 0 ? "loss" : "muted",
          cells,
        },
      },
    },
    { params: { id: "about" }, props: { pageCard: ["About & rules", "100 projects, 100 days.", "Every receipt stays up.", `${SITE.author} · ${SITE.location}`] } },
    { params: { id: "second-try" }, props: { pageCard: ["Same launch, posted twice", "Which try", "took off?", "100daysofslop.com/second-try"] } },
    { params: { id: "solo-businesses" }, props: { pageCard: ["Which takes in more?", "Vending machines", "or laundromats?", "100daysofslop.com/solo-businesses"] } },
    { params: { id: "pitch" }, props: { pageCard: ["I need 100 of these", "Pitch me a", "business.", "100daysofslop.com/pitch"] } },
    ...projects.map((p) => ({ params: { id: p.id }, props: { p } })),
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
  const news = props.news as { headline: string; at: string } | undefined;
  const siteCard = props.siteCard as { progress: string; net: string; netTone: "profit" | "loss" | "muted"; cells: CellTone[] } | undefined;
  const pageCard = props.pageCard as [string, string, string, string] | undefined;
  const jpeg = p
    ? await renderDayCard({
        label: news ? `Day ${p.day}, update from ${news.at}` : `Day ${p.day} of ${SITE.totalDays}`,
        headline: news ? news.headline : (p.data.headline ?? p.data.title),
        quiet: news ? p.data.title : `I guessed ${/^I\b/.test(p.data.guess!.text) ? p.data.guess!.text : lower(p.data.guess!.text)}`,
        loud: news ? undefined : (p.data.outcome?.text ?? "Waiting on numbers."),
        net: net(p.money.net),
        netTone: p.money.net > 0 ? "profit" : p.money.net < 0 ? "loss" : "muted",
        coverPath: coverFile(p.id),
      })
    : pageCard
      ? await renderPageCard(...pageCard)
      : await renderSiteCard(siteCard);
  return new Response(jpeg, { headers: { "Content-Type": "image/jpeg" } });
};
