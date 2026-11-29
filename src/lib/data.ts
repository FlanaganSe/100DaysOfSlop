import { getCollection, type CollectionEntry } from "astro:content";
import { SITE } from "./site";

export type Money = { earned: number; spent: number; net: number; asOf?: Date; entries: CollectionEntry<"ledgers">["data"]["entries"] };
type Entry = CollectionEntry<"projects">;
export type Project = Omit<Entry, "data"> & { data: Entry["data"] & { publishedAt: Date } } & { day: number; tint: Tint; money: Money; updates: CollectionEntry<"updates">[]; modifiedAt: Date; counts: Count[]; version: string };
export type Count = { label: string; value: number; at: Date; history: { at: Date; value: number }[] };

const TINTS = ["blue", "lime", "peach", "lilac", "sage"] as const;
export type Tint = (typeof TINTS)[number];

const ID = /^(\d{3})-[a-z0-9]+(-[a-z0-9]+)*$/;
const fail = (msg: string): never => {
  throw new Error(`[content] ${msg}`);
};

export const MIN_WORDS = 80;
/** Words of prose in a Markdown body: headings, code, tables and link addresses don't count. */
export const words = (md: string) =>
  md.replace(/```[\s\S]*?```/g, " ").replace(/^\s*(#|\|).*$/gm, " ").replace(/\]\([^)]*\)/g, "]").split(/\s+/).filter((w) => /[a-z0-9]/i.test(w)).length;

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
      // A published day has to be a real one: dated, pictured, linked and written up.
      const publishedAt = p.data.publishedAt ?? fail(`${p.id}: no publishedAt. Publish with "pnpm ship ${p.id}", which sets it`);
      if (!p.data.cover) fail(`${p.id}: a published day needs a cover photo or screenshot (cover.jpg beside index.md)`);
      else if (p.data.cover.src.width < 1200) fail(`${p.id}: the cover is ${p.data.cover.src.width}px wide; it needs at least 1200 so link previews and Google can show it large`);
      if (!p.data.url) fail(`${p.id}: a published day needs "url", the place a stranger can use or buy it (at the very least, its code on GitHub)`);
      if (!p.data.hours) fail(`${p.id}: a published day needs "hours", how long it took`);
      if (!p.data.guess) fail(`${p.id}: a published day needs "guess", what I expected before it went out`);
      else if (p.data.guess.at > publishedAt) fail(`${p.id}: the guess is dated after the day was published; a guess has to come first`);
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
      const modifiedAt = new Date(Math.max(+publishedAt, +(asOf ?? 0), +(mine[0]?.data.at ?? 0), +(readings.at(-1)?.at ?? 0)));
      // Changes whenever the share image would: link previews are cached by address, so the address carries this.
      const version = (earned - spent + 1e9).toString(36) + (+modifiedAt / 1000).toString(36);
      return { ...p, data: { ...p.data, publishedAt }, day, tint: TINTS[(day - 1) % TINTS.length]!, money: { earned, spent, net: earned - spent, asOf, entries }, updates: mine, modifiedAt, counts, version };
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

/** "012-bagel-vase/2026-12-13-fifth-sale" -> "2026-12-13-fifth-sale" */
export const slug = (u: { id: string }) => u.id.split("/")[1]!;
export const updatePath = (p: { id: string }, u: { id: string }) => `/projects/${p.id}/${slug(u)}/`;
export const pad = (day: number) => String(day).padStart(3, "0");
export const path = (p: { id: string }) => `/projects/${p.id}/`;

/** 6400 -> "$64", 1150 -> "$11.50". With `signed`, "+$64" or "−$9"; zero is never signed. */
export function usd(cents: number, signed = false) {
  const abs = Math.abs(cents) / 100;
  const body = "$" + (Number.isInteger(abs) ? abs.toLocaleString("en-US") : abs.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  if (!signed || cents === 0) return (cents < 0 ? "\u2212" : "") + body;
  return (cents < 0 ? "\u2212" : "+") + body;
}
export const tone = (cents: number) => (cents > 0 ? "text-profit" : cents < 0 ? "text-loss" : "text-muted");
export const day = (d: Date) => d.toLocaleDateString("en-US", { timeZone: SITE.timeZone, month: "short", day: "numeric", year: "numeric" });
export const time = (d: Date) => d.toLocaleTimeString("en-US", { timeZone: SITE.timeZone, hour: "numeric", minute: "2-digit" }) + " CT";
