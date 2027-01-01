import { createHash } from "node:crypto";
import { getCollection, type CollectionEntry } from "astro:content";
import { SITE } from "./site";

export type Money = { earned: number; spent: number; net: number; asOf?: Date; entries: CollectionEntry<"ledgers">["data"]["entries"] };
type Entry = CollectionEntry<"projects">;
export type Project = Omit<Entry, "data"> & { data: Entry["data"] & { publishedAt: Date } } & { day: number; money: Money; updates: CollectionEntry<"updates">[]; modifiedAt: Date; counts: Count[]; version: string };
export type Count = { label: string; value: number; at: Date; history: { at: Date; value: number }[] };

const ID = /^(\d{3})-[a-z0-9]+(-[a-z0-9]+)*$/;
const fail = (msg: string): never => {
  throw new Error(`[content] ${msg}`);
};

export const MIN_WORDS = 80;
/** Minimum prose words for a standalone update page to be indexed in Google Search & sitemap.xml. */
export const MIN_UPDATE_INDEX_WORDS = 80;

/** Words of prose in a Markdown body: headings, code, tables and link addresses don't count. */
export const words = (md: string) =>
  md.replace(/<!--[\s\S]*?-->/g, " ").replace(/```[\s\S]*?```/g, " ").replace(/^\s*(#|\|).*$/gm, " ").replace(/\]\([^)]*\)/g, "]").split(/\s+/).filter((w) => /[a-z0-9]/i.test(w)).length;

/** Plain-text excerpt from Markdown so homepage/day summaries never leak raw link or image syntax. */
export function plainExcerpt(md: string | undefined, max = 180): string {
  if (!md) return "";
  const cleaned = md
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/^\s{0,3}>\s?/gm, "")
    .replace(/[`*_~]/g, "");
  const para = cleaned
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .find((p) => p.length > 0) ?? "";
  if (para.length <= max) return para;
  const cut = para.lastIndexOf(" ", max - 1);
  return `${para.slice(0, cut > 40 ? cut : max - 1).trim()}…`;
}

/** Extract an 11-character YouTube video ID from a watch URL, short link, shorts URL, or raw ID. */
export function youtubeId(input: string | undefined): string | undefined {
  if (!input) return undefined;
  const trimmed = input.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const u = new URL(trimmed);
    const v = u.searchParams.get("v");
    if (v && /^[A-Za-z0-9_-]{11}$/.test(v)) return v;
    const m = /^\/(?:embed|shorts|live)\/([A-Za-z0-9_-]{11})|^\/([A-Za-z0-9_-]{11})/.exec(u.pathname);
    return m?.[1] ?? m?.[2];
  } catch {
    return undefined;
  }
}

let cache: Promise<Project[]> | undefined;
/** Every published project, newest day first, with its money added up. */
export const loadProjects = () => (cache ??= load());

async function load(): Promise<Project[]> {
  const [all, ledgers, updates, metrics] = await Promise.all([getCollection("projects"), getCollection("ledgers"), getCollection("updates"), getCollection("metrics")]);
  const ids = new Set(all.map((p) => p.id));
  const days = new Map<number, string>();
  for (const p of all) {
    const m = ID.exec(p.id) ?? fail(`folder "${p.id}" must look like 018-bagel-vase`);
    const day = Number(m[1]);
    if (day < 1 || day > SITE.totalDays) fail(`${p.id}: day must be 1-${SITE.totalDays}`);
    if (days.has(day)) fail(`day ${day} is used by both ${days.get(day)} and ${p.id}`);
    days.set(day, p.id);
  }
  for (const l of ledgers) if (!ids.has(l.id) && l.id !== SITE.overhead) fail(`ledger.json in "${l.id}" has no index.md beside it`);
  for (const m of metrics) if (!ids.has(m.id)) fail(`metrics.json in "${m.id}" has no index.md beside it`);
  for (const u of updates) {
    if (!ids.has(u.id.split("/")[0]!)) fail(`update "${u.id}" has no project index.md`);
    if (!/\/\d{4}-\d{2}-\d{2}-[a-z0-9-]+$/.test(u.id)) fail(`update "${u.id}" must be named like 2026-12-20-first-sale.md`);
  }

  return all
    .filter((p) => !p.data.draft)
    .map((p) => {
      const day = Number(p.id.slice(0, 3));
      // A published day documents real work. The write-up can be public before the product is.
      const publishedAt = p.data.publishedAt ?? fail(`${p.id}: no publishedAt. Publish with "pnpm ship ${p.id}", which sets it`);
      if (!p.data.cover) fail(`${p.id}: a published day needs a cover photo or screenshot: save cover.jpg beside index.md and add the line  cover: { src: ./cover.jpg, alt: "what it shows" }`);
      else if (p.data.cover.src.width < 1200) fail(`${p.id}: the cover is ${p.data.cover.src.width}px wide; it needs at least 1200 so link previews and Google can show it large`);
      if (p.data.url === undefined) fail(`${p.id}: a published day needs "url": a real product link, or null if there is none yet`);
      if (p.data.action && !p.data.url) fail(`${p.id}: "action" needs a product link; remove the button label until there is one`);
      if (!p.data.hours) fail(`${p.id}: a published day needs "hours", the time I have spent so far`);
      if (!p.data.guess) fail(`${p.id}: a published day needs "guess", what I expected before it went out`);
      else if (p.data.guess.at > publishedAt) fail(`${p.id}: the guess is dated after the day was published; a guess has to come first`);
      if (p.data.aiGuess && p.data.aiGuess.at > publishedAt) fail(`${p.id}: the AI guess is dated after the day was published; a guess has to come first`);
      if (p.data.video && !youtubeId(p.data.video)) fail(`${p.id}: "video" must be a YouTube link or 11-character video ID`);
      const n = words(p.body ?? "");
      if (n < MIN_WORDS) fail(`${p.id}: the write-up is ${n} words; a published day needs at least ${MIN_WORDS}`);
      const entries = [...(ledgers.find((l) => l.id === p.id)?.data.entries ?? [])].sort((a, b) => +a.at - +b.at);
      const refs = new Set<string>();
      for (const e of entries) {
        if (!e.ref) continue;
        if (refs.has(e.ref)) fail(`${p.id}: ledger ref "${e.ref}" appears twice`);
        refs.add(e.ref);
      }
      const earned = entries.filter((e) => e.kind === "earned").reduce((s, e) => s + e.cents, 0);
      const spent = entries.filter((e) => e.kind === "spent").reduce((s, e) => s + e.cents, 0);
      const mine = updates.filter((u) => u.id.startsWith(p.id + "/")).sort((a, b) => +b.data.at - +a.data.at);
      const asOf = entries.at(-1)?.at;
      // Latest reading per label, in the order each label first appeared.
      const readings = [...(metrics.find((m) => m.id === p.id)?.data.readings ?? [])].sort((a, b) => +a.at - +b.at);
      const byLabel = new Map<string, Count>();
      for (const r of readings) {
        const c = byLabel.get(r.label) ?? { label: r.label, value: r.value, at: r.at, history: [] };
        c.value = r.value;
        c.at = r.at;
        c.history.push({ at: r.at, value: r.value });
        byLabel.set(r.label, c);
      }
      const counts = [...byLabel.values()];
      const modifiedAt = new Date(Math.max(+publishedAt, +(p.data.outcome?.at ?? 0), +(asOf ?? 0), +(mine[0]?.data.at ?? 0), +(readings.at(-1)?.at ?? 0)));
      // Content hash of everything drawn on the share card so headline, guess, outcome, money or cover edits bust preview caches immediately.
      const version = createHash("sha256")
        .update(
          JSON.stringify([
            p.data.title,
            p.data.headline ?? "",
            p.data.guess!.text,
            p.data.outcome?.text ?? "",
            earned,
            spent,
            p.data.cover!.src.src,
            +modifiedAt,
            mine.map((u) => [u.id, u.data.headline]),
          ]),
        )
        .digest("hex")
        .slice(0, 10);
      return { ...p, data: { ...p.data, publishedAt }, day, money: { earned, spent, net: earned - spent, asOf, entries }, updates: mine, modifiedAt, counts, version };
    })
    .sort((a, b) => b.day - a.day);
}

/** What the experiment itself costs: the ledger in the SITE.overhead folder. Empty when there is none. */
export async function loadOverhead(): Promise<Money> {
  const entries = [...((await getCollection("ledgers")).find((l) => l.id === SITE.overhead)?.data.entries ?? [])].sort((a, b) => +a.at - +b.at);
  const earned = entries.filter((e) => e.kind === "earned").reduce((s, e) => s + e.cents, 0);
  const spent = entries.filter((e) => e.kind === "spent").reduce((s, e) => s + e.cents, 0);
  return { earned, spent, net: earned - spent, asOf: entries.at(-1)?.at, entries };
}

/** Every total on the site: the days plus what it costs to run the experiment at all. */
export function totals(projects: Project[], overhead?: Money) {
  const earned = projects.reduce((s, p) => s + p.money.earned, 0) + (overhead?.earned ?? 0);
  const spent = projects.reduce((s, p) => s + p.money.spent, 0) + (overhead?.spent ?? 0);
  const hours = projects.reduce((s, p) => s + (p.data.hours ?? 0), 0);
  return { earned, spent, net: earned - spent, hours };
}

/** Every distinct acquisition channel recorded on a project (`where` plus optional `channels`). */
export function allChannels(p: Project): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const ch of [p.data.where, ...(p.data.channels ?? [])]) {
    if (!ch) continue;
    const key = placeSlug(ch);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(ch);
  }
  return out;
}

/** Spend in whole US cents grouped by ledger category across all days and overhead. */
export function spendByCategory(projects: Project[], overhead?: Money): Record<string, number> {
  const out: Record<string, number> = {};
  const entries = [...(overhead?.entries ?? []), ...projects.flatMap((p) => p.money.entries)];
  for (const e of entries) {
    if (e.kind !== "spent") continue;
    const cat = e.category ?? "uncategorized";
    out[cat] = (out[cat] ?? 0) + e.cents;
  }
  return out;
}

/** Count of published projects by portfolio graduation tier. */
export function tierCounts(projects: Project[]): Record<string, number> {
  const out: Record<string, number> = { shipped: 0, signal: 0, traction: 0, contender: 0, breakout: 0 };
  for (const p of projects) {
    const t = p.data.tier ?? "shipped";
    out[t] = (out[t] ?? 0) + 1;
  }
  return out;
}

/** "012-bagel-vase/2026-12-13-fifth-sale" -> "2026-12-13-fifth-sale" */
/** Days that share a channel (`where` or `channels`), newest first, once there are enough to compare: "Etsy" -> /through/etsy/ */
export const MIN_PLACE_DAYS = 3;
export const placeSlug = (where: string) => where.toLowerCase().replace(/^the /, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const placePath = (where: string) => `/through/${placeSlug(where)}/`;
export function places(projects: Project[]) {
  const by = new Map<string, { where: string; days: Project[] }>();
  for (const p of projects) {
    for (const ch of allChannels(p)) {
      const key = placeSlug(ch);
      const place = by.get(key) ?? { where: ch, days: [] };
      place.days.push(p);
      by.set(key, place);
    }
  }
  return [...by.values()].filter((x) => x.days.length >= MIN_PLACE_DAYS);
}
/** Readers bet on whether a day makes any money in its first 30 days. */
export const BET_DAYS = 30;
export const betCloses = (p: Project) => new Date(+p.data.publishedAt + BET_DAYS * 86_400_000);
/** Money that arrived inside the 30 days, which settles the bet early. */
export const earnedInTime = (p: Project) => p.money.entries.some((e) => e.kind === "earned" && e.at <= betCloses(p));
export const betOpen = (p: Project) => Date.now() < +betCloses(p) && !earnedInTime(p);
const BET_LABELS = ["Bet yes", "Bet no"];
export const bets = (p: Project) => {
  const at = (label: string) => p.counts.find((c) => c.label === label)?.value ?? 0;
  return { yes: at("Bet yes"), no: at("Bet no") };
};
/** What people did with the product. The bets are shown on their own. */
export const productCounts = (p: Project) => p.counts.filter((c) => !BET_LABELS.includes(c.label));

/** Every place tried, however few times, for the results table. Days with no channel are left out. Best after costs first. */
export function bySpot(projects: Project[]) {
  const by = new Map<string, { where: string; days: Project[] }>();
  for (const p of projects) {
    for (const ch of allChannels(p)) {
      const key = placeSlug(ch);
      const cur = by.get(key) ?? { where: ch, days: [] };
      cur.days.push(p);
      by.set(key, cur);
    }
  }
  return [...by.values()]
    .map(({ where, days }) => ({
      where,
      label: where[0]!.toUpperCase() + where.slice(1),
      days,
      page: days.length >= MIN_PLACE_DAYS,
      paid: days.filter((p) => p.money.earned > 0).length,
      net: totals(days).net,
    }))
    .sort((a, b) => b.net - a.net);
}
export const latestChange = (days: Project[]) => days.reduce((d, p) => (p.modifiedAt > d ? p.modifiedAt : d), new Date(0));

export const slug = (u: { id: string }) => u.id.split("/")[1]!;
export const updatePath = (p: { id: string }, u: { id: string }) => `/projects/${p.id}/${slug(u)}/`;
export const pad = (day: number) => String(day).padStart(3, "0");
export const path = (p: { id: string }) => `/projects/${p.id}/`;
export const mdPath = (p: { id: string }) => `/projects/${p.id}.md`;

/** 6400 -> "$64", 1150 -> "$11.50". For amounts inside a sentence. */
export function usd(cents: number) {
  const abs = Math.abs(cents) / 100;
  return (cents < 0 ? "\u2212" : "") + "$" + (Number.isInteger(abs) ? abs.toLocaleString("en-US") : abs.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
}
/** What is left after costs, always signed and to the cent: "+$14.88", "\u2212$12.00". Zero is "$0.00". */
export const net = (cents: number) => (cents > 0 ? "+" : cents < 0 ? "\u2212" : "") + "$" + (Math.abs(cents) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const tone = (cents: number) => (cents > 0 ? "text-profit" : cents < 0 ? "text-loss" : "text-muted");

/** A usage result alone cannot establish a gain, loss or break-even. */
export type Result = "waiting" | "profit" | "loss" | "even";
export const result = (p: Project): Result => (!p.data.outcome || !p.money.entries.length ? "waiting" : p.money.net > 0 ? "profit" : p.money.net < 0 ? "loss" : "even");
export const fill: Record<Result, string> = { waiting: "border border-ink", profit: "bg-profit", loss: "bg-loss", even: "bg-muted" };
/** The pale background of a finished day on the board, and the mark that says the same thing without colour. */
export const tint: Record<Result, string> = { waiting: "bg-surface", profit: "bg-profit-tint", loss: "bg-loss-tint", even: "bg-surface" };
export const sign: Record<Result, string> = { waiting: "?", profit: "+", loss: "\u2212", even: "0" };
export const said: Record<Result, string> = { waiting: "waiting on numbers", profit: "made money", loss: "lost money", even: "broke even" };

const fmt = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleString("en-US", { timeZone: SITE.timeZone, ...o });
/** "Dec 12, 2026" */
export const day = (d: Date) => fmt(d, { month: "short", day: "numeric", year: "numeric" });
/** "Dec 12" */
export const short = (d: Date) => fmt(d, { month: "short", day: "numeric" });
/** "Dec 12, 8:16 AM", in US Central time. */
export const stamp = (d: Date) => fmt(d, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
/** "7 hours", "1 hour", "2.5 hours" */
export const hrs = (n: number) => `${n} ${n === 1 ? "hour" : "hours"}`;
