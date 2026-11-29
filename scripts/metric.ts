// Adds one dated reading of something that is not money to a project's metrics.json.
//   pnpm metric <project-folder> "<label>" <number> [--source etsy] [--at 2026-12-18T15:00:00-06:00]
//   pnpm metric 012-bagel-vase "Etsy views" 412 --source etsy
// Readings are a history: record the new total each time you look, do not edit the old one.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { CONTENT_DIR } from "../src/lib/site.ts";

const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? undefined : args.splice(i, 2)[1];
};
const die = (msg: string): never => {
  console.error(`metric: ${msg}`);
  process.exit(1);
};
const source = flag("source") ?? "manual";
const at = flag("at") ?? new Date().toISOString();
const [project, label = "", value = ""] = args;
const dir = `${CONTENT_DIR}/${project}`;
if (!project || !existsSync(`${dir}/index.md`)) die(`no project folder "${project}" in ${CONTENT_DIR}`);
if (label.length < 2 || label.length > 18) die(`label must be 2 to 18 characters, got "${label}"`);
if (!/^\d+(\.\d+)?$/.test(value)) die(`value must be a plain number like 412, got "${value}"`);
if (!/^[a-z0-9-]+$/.test(source)) die(`--source must be lowercase letters, digits or dashes, got "${source}"`);
if (Number.isNaN(Date.parse(at))) die(`--at is not a date: "${at}"`);

const file = `${dir}/metrics.json`;
const data: { readings: { at: string; label: string; value: number; source: string }[] } = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : { readings: [] };
data.readings.push({ at: new Date(at).toISOString(), label, value: Number(value), source });
data.readings.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
writeFileSync(file, JSON.stringify(data, null, 2) + "\n");
console.log(`metric: ${project} ${label} = ${value}`);
