import { allChannels, loadOverhead, loadProjects, path, slug, spendByCategory, tierCounts, totals, updatePath } from "../lib/data";
import { SITE } from "../lib/site";

// Every number on the site as one file, rebuilt on each deploy. A chart, a dashboard, a video overlay or
// a reader's spreadsheet can read this instead of scraping pages. Amounts are whole US cents.
// Payment references are left out on purpose: they stay in the repo's ledger files and off the site.
export async function GET({ site }: { site: URL | undefined }) {
  const projects = await loadProjects();
  const abs = (p: string) => new URL(p, site).href;
  const overhead = await loadOverhead();
  const sum = totals(projects, overhead);
  const line = (e: (typeof overhead.entries)[number]) => ({
    at: e.at.toISOString(),
    kind: e.kind,
    cents: e.cents,
    note: e.note,
    source: e.source,
    ...(e.category ? { category: e.category } : {}),
  });
  const latest = projects.reduce<Date | undefined>((d, p) => !d || p.modifiedAt > d ? p.modifiedAt : d, overhead.asOf);
  const body = {
    name: SITE.name,
    url: abs("/"),
    updatedAt: latest?.toISOString() ?? null,
    currency: "USD",
    daysStarted: projects.length,
    daysShipped: projects.length, // Historical name for the count of published write-ups, not products on sale.
    totalDays: SITE.totalDays,
    totals: { earnedCents: sum.earned, spentCents: sum.spent, netCents: sum.net, hours: sum.hours },
    spendByCategoryCents: spendByCategory(projects, overhead),
    tierCounts: tierCounts(projects),
    // Costs that belong to no single day. Included in the totals above.
    overhead: { earnedCents: overhead.earned, spentCents: overhead.spent, netCents: overhead.net, ledger: overhead.entries.map(line) },
    projects: [...projects].reverse().map((p) => ({
      day: p.day,
      id: p.id,
      title: p.data.title,
      headline: p.data.headline,
      type: p.data.type,
      where: p.data.where,
      channels: allChannels(p),
      tier: p.data.tier ?? "shipped",
      ...(p.data.mrrCents !== undefined ? { mrrCents: p.data.mrrCents } : {}),
      ...(p.data.preStagedDays !== undefined ? { preStagedDays: p.data.preStagedDays } : {}),
      status: p.data.status,
      url: abs(path(p)),
      productUrl: p.data.url,
      publishedAt: p.data.publishedAt.toISOString(),
      modifiedAt: p.modifiedAt.toISOString(),
      hours: p.data.hours,
      guess: p.data.guess && { text: p.data.guess.text, chance: p.data.guess.chance, at: p.data.guess.at.toISOString() },
      aiGuess: p.data.aiGuess && { ...p.data.aiGuess, at: p.data.aiGuess.at.toISOString() },
      outcome: p.data.outcome && { text: p.data.outcome.text, at: p.data.outcome.at.toISOString() },
      earnedCents: p.money.earned,
      spentCents: p.money.spent,
      netCents: p.money.net,
      ledger: p.money.entries.map(line),
      counts: p.counts.map((c) => ({ label: c.label, value: c.value, at: c.at.toISOString(), history: c.history.map((h) => ({ at: h.at.toISOString(), value: h.value })) })),
      updates: [...p.updates].reverse().map((u) => ({ at: u.data.at.toISOString(), headline: u.data.headline, url: abs(updatePath(p, u)), id: slug(u) })),
    })),
  };
  return new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } });
}
