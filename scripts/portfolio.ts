// Prints the Venture Studio portfolio exception brief directly from live project ledgers and metrics.
//   pnpm portfolio
// Tracks pot remaining against the $30,000 ceiling, spend by category, graduation tiers, WIP lane caps,
// ad circuit-breaker warnings (>$100 ad spend with $0 earned), and overdue day 7/14/30 checks.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { CONTENT_DIR, SITE } from "../src/lib/site.ts";
import { readDays } from "./front.ts";

const POT_CEILING_CENTS = 3_000_000; // $30,000
const AD_BREAKER_CENTS = 10_000; // $100 ad spend with $0 revenue triggers review
const DAY_MS = 86_400_000;

type Entry = { at: string; kind: "earned" | "spent"; cents: number; note: string; source: string; category?: string };
type Reading = { at: string; label: string; value: number };

const usd = (cents: number) => `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const readLedger = (dir: string): Entry[] => {
  const f = join(CONTENT_DIR, dir, "ledger.json");
  return existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as { entries: Entry[] }).entries : [];
};
const readMetrics = (dir: string): Reading[] => {
  const f = join(CONTENT_DIR, dir, "metrics.json");
  return existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as { readings: Reading[] }).readings : [];
};

const overhead = readLedger(SITE.overhead);
const allDays = readDays().filter((d) => !d.draft && d.publishedAt);
const byCat: Record<string, number> = {};
const tiers: Record<string, number> = { shipped: 0, signal: 0, traction: 0, contender: 0, breakout: 0 };

let totalEarned = 0;
let totalSpent = 0;
let totalMrr = 0;

for (const e of overhead) {
  if (e.kind === "earned") totalEarned += e.cents;
  else {
    totalSpent += e.cents;
    byCat[e.category ?? "uncategorized"] = (byCat[e.category ?? "uncategorized"] ?? 0) + e.cents;
  }
}

const alerts: string[] = [];
const activeLanes = { launchWindow: 0, improvement: 0, breakout: 0 };
const now = Date.now();

for (const d of allDays) {
  const entries = readLedger(d.id);
  const metrics = readMetrics(d.id).filter((r) => r.label !== "Bet yes" && r.label !== "Bet no");
  const earned = entries.filter((e) => e.kind === "earned").reduce((s, e) => s + e.cents, 0);
  const spent = entries.filter((e) => e.kind === "spent").reduce((s, e) => s + e.cents, 0);
  const adSpent = entries.filter((e) => e.kind === "spent" && e.category === "ads").reduce((s, e) => s + e.cents, 0);
  totalEarned += earned;
  totalSpent += spent;
  for (const e of entries) {
    if (e.kind === "spent") byCat[e.category ?? "uncategorized"] = (byCat[e.category ?? "uncategorized"] ?? 0) + e.cents;
  }
  const tier = d.field("tier") ?? "shipped";
  tiers[tier] = (tiers[tier] ?? 0) + 1;
  const mrr = Number(d.field("mrrCents") ?? "0");
  if (Number.isFinite(mrr) && mrr > 0) totalMrr += mrr;

  const status = d.field("status") ?? "running";
  const ageDays = Math.floor((now - Date.parse(d.publishedAt!)) / DAY_MS);
  if (status === "running") {
    if (ageDays <= 7) activeLanes.launchWindow++;
    if (tier === "signal" || tier === "traction" || tier === "contender") activeLanes.improvement++;
    if (tier === "breakout") activeLanes.breakout++;
  }
  if (adSpent >= AD_BREAKER_CENTS && earned === 0) {
    alerts.push(`[AD BREAKER] ${d.id}: spent ${usd(adSpent)} on ads with $0.00 earned — pause & fix offer`);
  }
  const lastReading = Math.max(0, ...metrics.map((r) => Date.parse(r.at)));
  const dueMark = [30, 14, 7].find((n) => ageDays >= n);
  if (dueMark && lastReading < Date.parse(d.publishedAt!) + dueMark * DAY_MS) {
    alerts.push(`[DUE DAY ${dueMark}] ${d.id}: missing check (age ${ageDays}d)`);
  }
}

if (activeLanes.improvement > 3) alerts.push(`[WIP CAP] Improvement lane has ${activeLanes.improvement} active (cap 3 — displace one)`);
if (activeLanes.breakout > 2) alerts.push(`[WIP CAP] Breakout lane has ${activeLanes.breakout} active (cap 2)`);

const remaining = POT_CEILING_CENTS - totalSpent;
console.log(`100 Days of Slop — Venture Studio Portfolio Brief`);
console.log(`Days shipped: ${allDays.length}/${SITE.totalDays} | Earned: ${usd(totalEarned)} | Spent: ${usd(totalSpent)} | Net: ${usd(totalEarned - totalSpent)} | MRR: ${usd(totalMrr)}`);
console.log(`$30K Pot remaining (gross spend basis): ${usd(remaining)} of ${usd(POT_CEILING_CENTS)}`);
console.log(`Tiers: ${Object.entries(tiers).map(([k, v]) => `${k}=${v}`).join("  ")}`);
console.log(`WIP lanes: launch-window(<=7d)=${activeLanes.launchWindow}/7  improvement=${activeLanes.improvement}/3  breakout=${activeLanes.breakout}/2`);
if (Object.keys(byCat).length) {
  console.log(`Spend by category: ${Object.entries(byCat).map(([k, v]) => `${k}=${usd(v)}`).join("  ")}`);
}
if (alerts.length) {
  console.log(`\nExceptions (${alerts.length}):`);
  for (const a of alerts) console.log(`  - ${a}`);
} else {
  console.log(`\nExceptions: none.`);
}
