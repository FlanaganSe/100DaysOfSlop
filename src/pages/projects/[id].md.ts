import type { APIRoute, GetStaticPaths } from "astro";
import { day, hrs, loadProjects, net, path, updatePath, usd, type Project } from "../../lib/data";
import { SITE } from "../../lib/site";

// Clean Markdown twin per published project (/projects/NNN-slug.md) for coding agents and scripts.
// Marked X-Robots-Tag: noindex in public/_headers so search engines index only the canonical HTML page.
export const getStaticPaths: GetStaticPaths = async () => {
  const projects = await loadProjects();
  return projects.map((p) => ({ params: { id: p.id }, props: { p } }));
};

export const GET: APIRoute = async ({ props, site }) => {
  const p = props.p as Project;
  const abs = (u: string) => new URL(u, site ?? SITE.url).href;
  const heading = p.data.headline ?? p.data.title;
  const lines = [
    `# Day ${p.day}: ${heading}`,
    "",
    `- Project: ${p.data.title} (${p.data.type})`,
    `- Canonical URL: ${abs(path(p))}`,
    `- Short URL: ${abs(`/${p.day}`)}`,
    `- Posted: ${day(p.data.publishedAt)} (${p.data.publishedAt.toISOString()})`,
    `- Status: ${p.data.status}`,
    `- Product URL: ${p.data.url ?? "None yet"}`,
    `- Unpaid hours: ${hrs(p.data.hours!)}`,
    `- After costs: ${p.money.entries.length ? `${net(p.money.net)} (${usd(p.money.earned)} in, ${usd(p.money.spent)} out)` : "Nothing in or out yet"}`,
    `- Guess (${day(p.data.guess!.at)}): ${p.data.guess!.text}`,
    `- Outcome: ${p.data.outcome ? `${p.data.outcome.text} (as of ${day(p.data.outcome.at)})` : "Waiting on results"}`,
  ];
  if (p.data.pitchedBy) lines.push(`- Pitched by: ${p.data.pitchedBy.name}${p.data.pitchedBy.url ? ` (${p.data.pitchedBy.url})` : ""}`);
  if (p.counts.length) {
    lines.push(`- Metrics: ${p.counts.map((c) => `${c.label}: ${c.value.toLocaleString("en-US")} (${day(c.at)})`).join("; ")}`);
  }
  lines.push("", p.data.summary, "", (p.body ?? "").trim());
  if (p.money.entries.length) {
    lines.push("", "## Ledger");
    for (const e of p.money.entries) {
      lines.push(`- ${day(e.at)} | ${e.kind === "earned" ? "+" : "-"}${usd(e.cents)} | ${e.note} (${e.source})`);
    }
  }
  if (p.updates.length) {
    lines.push("", "## Updates");
    for (const u of p.updates) {
      lines.push(`### ${day(u.data.at)} — ${u.data.headline}`, "", `URL: ${abs(updatePath(p, u))}`, "", (u.body ?? "").trim(), "");
    }
  }
  lines.push("", `---`, `Part of ${SITE.name} (${abs("/")}) by ${SITE.author}. Full machine-readable data: ${abs("/data.json")}.`);
  return new Response(lines.join("\n") + "\n", { headers: { "Content-Type": "text/markdown; charset=utf-8" } });
};
