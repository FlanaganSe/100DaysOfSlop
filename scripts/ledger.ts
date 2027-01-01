// Adds one money entry to a project's ledger.json. Use this instead of editing the JSON by hand.
//   pnpm ledger <project-folder> <earned|spent> <dollars> "<note>" [--source ebay] [--category ads] [--ref ORDER-123] [--at 2026-12-18T15:00:00-06:00]
// With --ref the command is safe to repeat: an entry with the same ref is skipped, not added twice.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { mkdirSync } from "node:fs";
import { CONTENT_DIR, SITE } from "../src/lib/site.ts";

const CATEGORIES = new Set(["ads", "inventory", "compute", "infra", "production", "fees", "refund", "other"]);
type Entry = { at: string; kind: string; cents: number; note: string; source: string; category?: string; ref?: string };

const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? undefined : args.splice(i, 2)[1];
};
const die = (msg: string): never => {
  console.error(`ledger: ${msg}`);
  process.exit(1);
};
const source = flag("source") ?? "manual";
const category = flag("category");
const ref = flag("ref");
const at = flag("at") ?? new Date().toISOString();
const [project, kind, dollars = "", note] = args;

const dir = `${CONTENT_DIR}/${project}`;
// The overhead folder holds only a ledger, so it has no index.md to look for.
if (project === SITE.overhead) mkdirSync(dir, { recursive: true });
else if (!project || !existsSync(`${dir}/index.md`)) die(`no project folder "${project}" in ${CONTENT_DIR}`);
if (kind !== "earned" && kind !== "spent") die(`kind must be earned or spent, got "${kind}"`);
if (!/^\d+(\.\d{1,2})?$/.test(dollars)) die(`amount must look like 24 or 24.50, got "${dollars}"`);
if (!note) die("a note is required");
if (!/^[a-z0-9-]+$/.test(source)) die(`--source must be lowercase letters, digits or dashes, got "${source}"`);
if (category && !CATEGORIES.has(category)) die(`--category must be one of ${[...CATEGORIES].join(", ")}, got "${category}"`);
if (Number.isNaN(Date.parse(at))) die(`--at is not a date: "${at}"`);
const cents = Math.round(Number(dollars) * 100);
if (cents <= 0) die("amount must be more than zero");

const file = `${dir}/ledger.json`;
const ledger: { entries: Entry[] } = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : { entries: [] };
const same = ref ? ledger.entries.find((e) => e.ref === ref) : undefined;
if (same) {
  // The same event again is safe to skip. A different amount or kind under the same ref is a mistake
  // (a fee recorded with its sale's order id, say), and skipping it would silently lose money.
  if (same.kind === kind && same.cents === cents) {
    console.log(`ledger: ${ref} already recorded, nothing added`);
    process.exit(0);
  }
  die(`--ref ${ref} is already used by a different entry (${same.kind} $${(same.cents / 100).toFixed(2)}, "${same.note}"). Give this one its own ref, e.g. ${ref}-fee`);
}
ledger.entries.push({
  at: new Date(at).toISOString(),
  kind: kind as string,
  cents,
  note: note as string,
  source,
  ...(category ? { category } : {}),
  ...(ref ? { ref } : {}),
});
ledger.entries.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
writeFileSync(file, JSON.stringify(ledger, null, 2) + "\n");
console.log(`ledger: ${project} ${kind} $${(cents / 100).toFixed(2)}${category ? ` [${category}]` : ""} (${note})`);
