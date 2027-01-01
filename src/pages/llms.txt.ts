import type { APIContext } from "astro";
import { hrs, loadOverhead, loadProjects, mdPath, net, path, spendByCategory, tierCounts, totals, usd } from "../lib/data";
import { projectRules, SITE } from "../lib/site";

// Compact machine-readable directory for coding agents and research scripts (kept out of Google Search via X-Robots-Tag: noindex).
export async function GET({ site }: APIContext) {
  const projects = await loadProjects();
  const overhead = await loadOverhead();
  const sum = totals(projects, overhead);
  const byCat = spendByCategory(projects, overhead);
  const tiers = tierCounts(projects);
  const abs = (p: string) => new URL(p, site ?? SITE.url).href;
  const lines = [
    `# ${SITE.name}`,
    "",
    `> ${SITE.description}`,
    "",
    `- Author: ${SITE.author} (${SITE.location}, ${SITE.company.name}: ${SITE.company.url})`,
    `- Progress: ${projects.length} of ${SITE.totalDays} projects started`,
    `- Running totals: ${net(sum.net)} after costs (${usd(sum.earned)} made, ${usd(sum.spent)} spent including Day 0 setup costs, ${hrs(sum.hours)} unpaid)`,
    ...(projects.length
      ? [`- Portfolio tiers: ${Object.entries(tiers).filter(([, c]) => c > 0).map(([k, c]) => `${k}=${c}`).join(", ")}`]
      : []),
    ...(Object.keys(byCat).length
      ? [`- Spend by category: ${Object.entries(byCat).map(([k, c]) => `${k}=${usd(c)}`).join(", ")}`]
      : []),
    `- Contact: ${SITE.email}`,
    "",
    "## Rules",
    ...projectRules.map((r, i) => `${i + 1}. **${r.name}** ${r.text}`),
    "",
    "## Core Links",
    `- [Home](${abs("/")})`,
    `- [About & Rules](${abs("/about/")})`,
    `- [Pitch an Idea](${abs("/pitch/")})`,
    `- [What One-Person Businesses Make](${abs("/solo-businesses/")}): US sales before costs for 223 kinds of business with no employees, 2024 Census Bureau data.`,
    `- [Should You Post a Launch Again?](${abs("/second-try/")}): How second tries went for launches posted twice to Hacker News.`,
    `- [All Days](${abs("/projects/")})`,
    `- [Open Data (JSON)](${abs("/data.json")}): Every project, ledger entry, category spend, tier, metric reading, and update in whole US cents.`,
    `- [Full-Text RSS Feed](${abs("/rss.xml")})`,
  ];
  if (projects.length) {
    lines.push("", "## Projects (Markdown twins)");
    for (const p of projects) {
      const money = p.money.entries.length ? `${net(p.money.net)} after costs` : "nothing in or out yet";
      const tier = p.data.tier ? `, tier: ${p.data.tier}` : "";
      lines.push(`- [Day ${p.day}: ${p.data.headline ?? p.data.title}](${abs(mdPath(p))}) ([HTML](${abs(path(p))})) — ${p.data.summary} (${money}, ${hrs(p.data.hours!)}${tier})`);
    }
  }
  return new Response(lines.join("\n") + "\n", { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
