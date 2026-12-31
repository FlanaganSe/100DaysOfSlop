// Publishes a draft day: stamps publishedAt with the time it actually goes live and removes the draft flag.
//   pnpm ship 019-sticker-club
// Then `pnpm build` and push. Stamping here, not when the folder is created, keeps the date honest
// when a draft is started the night before.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { CONTENT_DIR, IS_SAMPLE } from "../src/lib/site.ts";

const [project] = process.argv.slice(2);
const die = (msg: string): never => {
  console.error(`ship: ${msg}`);
  process.exit(1);
};
const file = `${CONTENT_DIR}/${project}/index.md`;
if (!project || !existsSync(file)) die(`no project folder "${project}" in ${CONTENT_DIR}`);
const text = readFileSync(file, "utf8");
const m = /^---\n([\s\S]*?)\n---\n/.exec(text) ?? die(`${file} has no front matter`);
let front = m[1] as string;
if (!/^draft:\s*true\s*$/m.test(front)) die(`${project} is not a draft; it is already published`);
if (/\bTODO\b/.test(front)) die(`${project} still has a TODO in its front matter`);
if (!/^hours:/m.test(front) || /^hours:\s*0\s*$/m.test(front)) die(`${project}: set "hours" to the time spent so far`);
if (!/^url:/m.test(front)) die(`${project}: set "url" to a product link, or null if there is none yet`);
front = front.replace(/^draft:.*\n?/m, "").replace(/^publishedAt:.*\n?/m, "").trimEnd() + `\npublishedAt: ${new Date().toISOString()}`;
writeFileSync(file, `---\n${front}\n---\n` + text.slice(m[0].length));
if (!IS_SAMPLE) execFileSync("node", ["scripts/readme.ts"], { stdio: "inherit" });
console.log(`ship: ${project} is published as of now. Run pnpm build, look at the page, then push.`);
