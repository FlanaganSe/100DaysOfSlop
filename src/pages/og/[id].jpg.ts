import { readdirSync } from "node:fs";
import type { APIRoute, GetStaticPaths } from "astro";
import { loadProjects, pad, usd, type Project } from "../../lib/data";
import { renderDayCard, renderSiteCard } from "../../lib/og";
import { CONTENT_DIR, SITE } from "../../lib/site";

// One share image per project, plus /og/home.jpg for every other page.
export const getStaticPaths: GetStaticPaths = async () => {
  const projects = await loadProjects();
  return [{ params: { id: "home" }, props: { count: projects[0]?.day ?? 0 } }, ...projects.map((p) => ({ params: { id: p.id }, props: { p } }))];
};

// The share image is built from the original photo beside index.md, which must be named cover.<ext>.
function coverFile(id: string) {
  const dir = `${CONTENT_DIR}/${id}`;
  const name = readdirSync(dir).find((f) => /^cover\.(jpe?g|png|webp)$/.test(f));
  if (!name) throw new Error(`[content] ${id}: the cover image must be named cover.jpg, cover.png or cover.webp`);
  return `${dir}/${name}`;
}

export const GET: APIRoute = async ({ props }) => {
  const p = props.p as Project | undefined;
  const count = props.count as number | undefined;
  const jpeg = p
    ? await renderDayCard({
        day: p.day,
        type: p.data.type,
        title: p.data.title,
        summary: p.data.summary,
        net: usd(p.money.net, true),
        netTone: p.money.net > 0 ? "profit" : p.money.net < 0 ? "loss" : "muted",
        made: usd(p.money.earned),
        spent: usd(p.money.spent),
        coverPath: p.data.cover ? coverFile(p.id) : undefined,
      })
    : await renderSiteCard(count ? `Day ${pad(count)} of ${SITE.totalDays}` : undefined);
  return new Response(jpeg, { headers: { "Content-Type": "image/jpeg" } });
};
