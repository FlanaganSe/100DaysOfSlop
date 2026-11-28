import { getCollection, type CollectionEntry } from "astro:content";
import { SITE } from "./site";

export type Money = { earned: number; spent: number; net: number; asOf?: Date; entries: CollectionEntry<"ledgers">["data"]["entries"] };
export type Project = CollectionEntry<"projects"> & { day: number; tint: Tint; money: Money; updates: CollectionEntry<"updates">[]; modifiedAt: Date };

const TINTS = ["blue", "lime", "peach", "lilac", "sage"] as const;
export type Tint = (typeof TINTS)[number];

const ID = /^(\d{3})-[a-z0-9]+(-[a-z0-9]+)*$/;
const fail = (msg: string): never => {
  throw new Error(`[content] ${msg}`);
};

let cache: Promise<Project[]> | undefined;
/** Every published project, newest day first, with its money added up. */
export const loadProjects = () => (cache ??= load());

async function load(): Promise<Project[]> {
  const [all, ledgers, updates] = await Promise.all([getCollection("projects"), getCollection("ledgers"), getCollection("updates")]);
  const ids = new Set(all.map((p) => p.id));
  const days = new Map<number, string>();
  for (const p of all) {
    const m = ID.exec(p.id) ?? fail(`folder "${p.id}" must look like 018-bagel-vase`);
    const day = Number(m[1]);
    if (day < 1 || day > SITE.totalDays) fail(`${p.id}: day must be 1-${SITE.totalDays}`);
    if (days.has(day)) fail(`day ${day} is used by both ${days.get(day)} and ${p.id}`);
    days.set(day, p.id);
  }
  for (const l of ledgers) if (!ids.has(l.id)) fail(`ledger.json in "${l.id}" has no index.md beside it`);
  for (const u of updates) {
    if (!ids.has(u.id.split("/")[0]!)) fail(`update "${u.id}" has no project index.md`);
    if (!/\/\d{4}-\d{2}-\d{2}-[a-z0-9-]+$/.test(u.id)) fail(`update "${u.id}" must be named like 2026-12-20-first-sale.md`);
  }

  return all
    .filter((p) => !p.data.draft)
    .map((p) => {
      const day = Number(p.id.slice(0, 3));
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
      const modifiedAt = new Date(Math.max(+p.data.publishedAt, +(asOf ?? 0), +(mine[0]?.data.at ?? 0)));
      return { ...p, day, tint: TINTS[(day - 1) % TINTS.length]!, money: { earned, spent, net: earned - spent, asOf, entries }, updates: mine, modifiedAt };
    })
    .sort((a, b) => b.day - a.day);
}

export function totals(projects: Project[]) {
  const earned = projects.reduce((s, p) => s + p.money.earned, 0);
  const spent = projects.reduce((s, p) => s + p.money.spent, 0);
  return { earned, spent, net: earned - spent };
}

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
