import type { APIContext } from "astro";
import { hrs, loadOverhead, loadProjects, mdPath, net, path, totals, usd } from "../lib/data";
import { projectRules, SITE } from "../lib/site";

// Compact machine-readable directory for coding agents and research scripts (kept out of Google Search via X-Robots-Tag: noindex).
export async function GET({ site }: APIContext) {
  const projects = await loadProjects();
  const overhead = await loadOverhead();
  const sum = totals(projects, overhead);
  const abs = (p: string) => new URL(p, site ?? SITE.url).href;
  const lines = [
    `# ${SITE.name}`,
    "",
    `> ${SITE.description}`,
    "",
    `- Author: ${SITE.author} (${SITE.location}, ${SITE.company.name}: ${SITE.company.url})`,
    `- Progress: ${projects.length} of ${SITE.totalDays} projects started`,
    `- Running totals: ${net(sum.net)} after costs (${usd(sum.earned)} made, ${usd(sum.spent)} spent including Day 0 setup costs, ${hrs(sum.hours)} unpaid)`,
    `- Contact: ${SITE.email}`,
    "",
    "## Rules",
    ...projectRules.map((r, i) => `${i + 1}. **${r.name}** ${r.text}`),
    "",
    "## Core Links",
    `- [Home](${abs("/")})`,
    `- [About & Rules](${abs("/about/")})`,
    `- [Pitch an Idea](${abs("/pitch/")})`,
    `- [All Days](${abs("/projects/")})`,
    `- [Open Data (JSON)](${abs("/data.json")}): Every project, ledger entry, metric reading, and update in whole US cents.`,
    `- [Full-Text RSS Feed](${abs("/rss.xml")})`,
  ];
  if (projects.length) {
    lines.push("", "## Projects (Markdown twins)");
    for (const p of projects) {
      const money = p.money.entries.length ? `${net(p.money.net)} after costs` : "nothing in or out yet";
      lines.push(`- [Day ${p.day}: ${p.data.headline ?? p.data.title}](${abs(mdPath(p))}) ([HTML](${abs(path(p))})) — ${p.data.summary} (${money}, ${hrs(p.data.hours!)})`);
    }
  }
  return new Response(lines.join("\n") + "\n", { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
