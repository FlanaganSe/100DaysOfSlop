import { loadProjects, path, slug, totals, updatePath } from "../lib/data";
import { SITE } from "../lib/site";

// Every number on the site as one file, rebuilt on each deploy. A chart, a dashboard, a video overlay or
// a reader's spreadsheet can read this instead of scraping pages. Amounts are whole US cents.
// Payment references are left out on purpose: they stay in the repo's ledger files and off the site.
export async function GET({ site }: { site: URL | undefined }) {
  const projects = await loadProjects();
  const abs = (p: string) => new URL(p, site).href;
  const sum = totals(projects);
  const body = {
    name: SITE.name,
    url: abs("/"),
    updatedAt: projects.reduce((d, p) => (p.modifiedAt > d ? p.modifiedAt : d), new Date(0)).toISOString(),
    currency: "USD",
    daysShipped: projects.length,
    totalDays: SITE.totalDays,
    totals: { earnedCents: sum.earned, spentCents: sum.spent, netCents: sum.net },
    projects: [...projects].reverse().map((p) => ({
      day: p.day,
      id: p.id,
      title: p.data.title,
      type: p.data.type,
      status: p.data.status,
      url: abs(path(p)),
      productUrl: p.data.url,
      publishedAt: p.data.publishedAt.toISOString(),
      modifiedAt: p.modifiedAt.toISOString(),
      hours: p.data.hours,
      earnedCents: p.money.earned,
      spentCents: p.money.spent,
      netCents: p.money.net,
      ledger: p.money.entries.map((e) => ({ at: e.at.toISOString(), kind: e.kind, cents: e.cents, note: e.note, source: e.source })),
      counts: p.counts.map((c) => ({ label: c.label, value: c.value, at: c.at.toISOString(), history: c.history.map((h) => ({ at: h.at.toISOString(), value: h.value })) })),
      updates: [...p.updates].reverse().map((u) => ({ at: u.data.at.toISOString(), headline: u.data.headline, url: abs(updatePath(p, u)), id: slug(u) })),
    })),
  };
  return new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } });
}
