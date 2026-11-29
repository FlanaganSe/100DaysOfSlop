// The full test run: `pnpm test`. Needs Google Chrome installed.
//   1. Broken content must stop the build with a readable message.
//   2. The site is built twice (real content, then the sample projects in tests/fixtures), served the
//      way Cloudflare serves it, and opened on a phone and a desktop: no sideways scroll, no console
//      errors, no request to another site, no accessibility violations, sorting and sharing work,
//      and the pages still work with JavaScript off.
// Screenshots of every page land in shots/ for a human or an agent to look at.
import { spawn, spawnSync } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { AxeBuilder } from "@axe-core/playwright";
import { chromium, type Browser } from "playwright-core";

const FIXTURES = "tests/fixtures/projects";
const PORT = 8799;
const BASE = `http://localhost:${PORT}`;
const only = process.argv[2]; // "content" or "browser" to run one half
let failed = 0;
const ok = (name: string) => console.log(`  ok    ${name}`);
const bad = (name: string, detail: string) => (failed++, console.log(`  FAIL  ${name}\n        ${detail.split("\n").join("\n        ")}`));
const run = (cmd: string, args: string[], env: Record<string, string> = {}) => {
  const r = spawnSync(cmd, args, { env: { ...process.env, ...env }, encoding: "utf8" });
  return { code: r.status ?? 1, out: (r.stdout ?? "") + (r.stderr ?? "") };
};

// ---------- 1. broken content ----------
type Case = { name: string; expect: RegExp; file: string; content?: string; edit?: [string | RegExp, string] };
const body = "This write-up exists only to test what the build does when one of the files beside it is wrong. ".repeat(6);
const good = `---\ntitle: "Extra Day"\nsummary: "A project that exists only to test what happens when one of its files is wrong."\ntype: Test\nicon: circle-dot\npublishedAt: 2026-12-20T15:00:00Z\nurl: https://example.com/extra\nhours: 4\nguess: { text: "Nobody notices.", at: 2026-12-20T09:00:00Z }\ncover:\n  src: ./cover.jpg\n  alt: "A sample photo standing in for this project"\n---\n\n${body}\n`;
const cases: Case[] = [
  { name: "missing field", file: "013-extra/index.md", content: good.replace(/^summary:.*\n/m, ""), expect: /summary/ },
  { name: "unknown field", file: "013-extra/index.md", content: good.replace("type: Test", "type: Test\nsubtitle: nope"), expect: /subtitle/ },
  { name: "summary too long", file: "013-extra/index.md", content: good.replace(/summary: ".*"/, `summary: "${"word ".repeat(40)}"`), expect: /summary/ },
  { name: "bad date", file: "013-extra/index.md", content: good.replace("2026-12-20T15:00:00Z", "last tuesday"), expect: /publishedAt/ },
  { name: "unknown icon", file: "013-extra/index.md", content: good.replace("circle-dot", "not-an-icon"), expect: /unknown icon "not-an-icon"/ },
  { name: "bad folder name", file: "13_Extra/index.md", content: good, expect: /must look like 018-bagel-vase/ },
  { name: "duplicate day", file: "012-extra/index.md", content: good, expect: /day 12 is used by both/ },
  { name: "day out of range", file: "101-extra/index.md", content: good, expect: /day must be 1-100/ },
  { name: "missing cover photo", file: "013-extra/index.md", content: good.replace("./cover.jpg", "./not-there.jpg"), expect: /cover|not-there/ },
  { name: "published day without a cover", file: "013-extra/index.md", content: good.replace(/cover:\n.*\n.*\n/, ""), expect: /needs a cover photo/ },
  { name: "published day without a link", file: "013-extra/index.md", content: good.replace(/^url:.*\n/m, ""), expect: /needs "url"/ },
  { name: "published day with headings but no story", file: "013-extra/index.md", content: good.replace(body, "## What I made\n\n## Who I showed it to\n\n## What happened"), expect: /write-up is 0 words/ },
  { name: "published day without hours", file: "013-extra/index.md", content: good.replace(/^hours:.*\n/m, ""), expect: /needs "hours"/ },
  { name: "published day without a guess", file: "013-extra/index.md", content: good.replace(/^guess:.*\n/m, ""), expect: /needs "guess"/ },
  { name: "guess dated after publishing", file: "013-extra/index.md", content: good.replace("at: 2026-12-20T09:00:00Z", "at: 2026-12-21T09:00:00Z"), expect: /guess has to come first/ },
  { name: "published day with no date", file: "013-extra/index.md", content: good.replace(/^publishedAt:.*\n/m, ""), expect: /no publishedAt/ },
  { name: "metrics without a project", file: "013-ghost/metrics.json", content: `{"readings":[]}`, expect: /has no index\.md beside it/ },
  { name: "ledger without a project", file: "013-ghost/ledger.json", content: `{"entries":[]}`, expect: /has no index\.md beside it/ },
  { name: "cents not a whole number", file: "001-menu-fix/ledger.json", edit: ["1200", "12.5"], expect: /cents/ },
  { name: "bad ledger kind", file: "001-menu-fix/ledger.json", edit: ['"spent"', '"lost"'], expect: /kind/ },
  { name: "duplicate payment ref", file: "003-tab-nap/ledger.json", content: JSON.stringify({ entries: [1, 2].map(() => ({ at: "2026-12-03T16:00:00Z", kind: "earned", cents: 300, note: "Licence", source: "stripe", ref: "ch_1" })) }), expect: /ref "ch_1" appears twice/ },
  { name: "badly named update", file: "001-menu-fix/updates/followup.md", content: `---\nat: 2026-12-05T15:00:00Z\nheadline: "Something happened later"\n---\n\nText.\n`, expect: /must be named like/ },
];

function contentTests() {
  console.log("Broken content stops the build:");
  // Scratch copies live inside the repo: Astro moves files into outDir and cannot cross disks.
  const root = ".test-tmp";
  rmSync(root, { recursive: true, force: true });
  for (const c of cases) {
    const slug = c.name.replace(/\W+/g, "-");
    const dir = join(root, slug, "projects");
    cpSync(FIXTURES, dir, { recursive: true });
    const target = join(dir, c.file);
    mkdirSync(join(target, ".."), { recursive: true });
    if (c.content !== undefined) writeFileSync(target, c.content);
    if (c.file.endsWith("index.md")) cpSync(join(FIXTURES, "002-tape-deck/cover.jpg"), join(target, "../cover.jpg"));
    else if (c.edit) {
      const r = run("sed", ["-i.bak", "-e", `s/${c.edit[0]}/${c.edit[1]}/`, target]);
      rmSync(target + ".bak", { force: true });
      if (r.code) throw new Error(r.out);
    }
    const r = run("pnpm", ["exec", "astro", "build", "--force", "--outDir", join(root, slug, "dist")], { CONTENT_DIR: `./${dir}`, NO_COLOR: "1" });
    if (r.code === 0) bad(c.name, "the build passed but should have failed");
    else if (!c.expect.test(r.out)) bad(c.name, `failed, but the message does not match ${c.expect}:\n${r.out.split("\n").filter((l) => /error|\[content\]|invalid|required/i.test(l)).slice(0, 6).join("\n")}`);
    else ok(c.name);
  }
  {
    // A draft must leave no trace at all.
    const dir = join(root, "draft", "projects");
    cpSync(FIXTURES, dir, { recursive: true });
    mkdirSync(join(dir, "013-secret-thing"));
    // A draft may be unfinished: no date, no photo, no link, no story.
    writeFileSync(join(dir, "013-secret-thing/index.md"), good.replace("Extra Day", "Secret Thing").replace("type: Test", "type: Test\ndraft: true").replace(/^publishedAt:.*\n/m, "").replace(/^url:.*\n/m, "").replace(/^hours:.*\n/m, "").replace(/^guess:.*\n/m, "").replace(/cover:\n.*\n.*\n/, "").replace(body, ""));
    const out = join(root, "draft", "dist");
    const r = run("pnpm", ["exec", "astro", "build", "--force", "--outDir", out], { CONTENT_DIR: `./${dir}`, NO_COLOR: "1" });
    const hits = run("grep", ["-rli", "-e", "secret-thing", "-e", "Secret Thing", out]).out.trim();
    if (r.code) bad("draft stays hidden", r.out.slice(-600));
    else if (hits) bad("draft stays hidden", `the draft is mentioned in:\n${hits}`);
    else ok("draft stays hidden");
  }
  {
    // The command-line tools: ship stamps the date, and the ledger refuses a reused reference.
    const dir = join(root, "cli", "projects");
    cpSync(FIXTURES, dir, { recursive: true });
    const env = { CONTENT_DIR: `./${dir}` };
    const made = run("node", ["scripts/new-day.ts", "cli-test", "CLI Test"], env);
    const draft = readFileSync(join(dir, "013-cli-test/index.md"), "utf8");
    if (made.code || /publishedAt/.test(draft) || !/draft: true/.test(draft)) bad("new day is an undated draft", made.out + draft);
    else ok("new day is an undated draft");
    const early = run("node", ["scripts/ship.ts", "013-cli-test"], env);
    if (early.code === 0 || !/TODO/.test(early.out)) bad("ship refuses a draft with TODOs", early.out);
    else ok("ship refuses a draft with TODOs");
    writeFileSync(join(dir, "013-cli-test/index.md"), draft.replace(/TODO[^"]*/g, "A filled-in line that is long enough to pass the summary length rule.").replace('type: "A filled-in line that is long enough to pass the summary length rule."', "type: Test").replace(/^url:.*$/m, "url: https://example.com/cli").replace(/text: "[^"]*"/, 'text: "Nobody notices."'));
    const noHours = run("node", ["scripts/ship.ts", "013-cli-test"], env);
    if (noHours.code === 0 || !/hours/.test(noHours.out)) bad("ship refuses a day with no hours", noHours.out);
    else ok("ship refuses a day with no hours");
    writeFileSync(join(dir, "013-cli-test/index.md"), readFileSync(join(dir, "013-cli-test/index.md"), "utf8").replace(/^hours: 0$/m, "hours: 3"));
    const before = Date.now();
    const shipped = run("node", ["scripts/ship.ts", "013-cli-test"], env);
    const after = readFileSync(join(dir, "013-cli-test/index.md"), "utf8");
    const at = Date.parse(/publishedAt: (\S+)/.exec(after)?.[1] ?? "");
    if (shipped.code || /draft/.test(after) || !(at >= before - 1000 && at <= Date.now())) bad("ship stamps the date at publish time", shipped.out + after);
    else ok("ship stamps the date at publish time");
    const again = run("node", ["scripts/ship.ts", "013-cli-test"], env);
    if (again.code === 0) bad("ship refuses a page that is already published", again.out);
    else ok("ship refuses a page that is already published");

    const led = (...a: string[]) => run("node", ["scripts/ledger.ts", "012-bagel-vase", ...a], env);
    const count = () => (JSON.parse(readFileSync(join(dir, "012-bagel-vase/ledger.json"), "utf8")) as { entries: unknown[] }).entries.length;
    const n = count();
    const sale = led("earned", "24", "One vase on Etsy", "--source", "etsy", "--ref", "order-77");
    const repeat = led("earned", "24", "One vase on Etsy", "--source", "etsy", "--ref", "order-77");
    const fee = led("spent", "2.10", "Etsy fee", "--source", "etsy", "--ref", "order-77");
    const fee2 = led("spent", "2.10", "Etsy fee", "--source", "etsy", "--ref", "order-77-fee");
    if (sale.code || repeat.code || count() !== n + 2) bad("ledger: the same entry twice is added once", sale.out + repeat.out);
    else ok("ledger: the same entry twice is added once");
    const over = run("node", ["scripts/ledger.ts", "000-day-zero", "spent", "9", "The email tool, first month"], env);
    if (over.code) bad("ledger: running costs go in the day-zero folder", over.out);
    else ok("ledger: running costs go in the day-zero folder");
    if (fee.code === 0 || !/already used by a different entry/.test(fee.out) || fee2.code) bad("ledger: a fee under its sale's ref is refused, not dropped", fee.out + fee2.out);
    else ok("ledger: a fee under its sale's ref is refused, not dropped");
  }
  rmSync(root, { recursive: true, force: true });
}

// ---------- 2. the built site in a browser ----------
async function serve<T>(fn: () => Promise<T>): Promise<T> {
  const server = spawn("pnpm", ["exec", "wrangler", "dev", "--port", String(PORT), "--inspector-port", "0"], { stdio: "ignore", detached: true });
  try {
    for (let i = 0; ; i++) {
      if (await fetch(BASE + "/").then((r) => r.ok, () => false)) break;
      if (i > 60) throw new Error("the preview server did not start");
      await new Promise((r) => setTimeout(r, 500));
    }
    return await fn();
  } finally {
    if (server.pid) process.kill(-server.pid);
  }
}

async function audit(browser: Browser, state: string, paths: string[]) {
  for (const [size, viewport] of [["phone", { width: 390, height: 844 }], ["desktop", { width: 1280, height: 900 }]] as const) {
    const ctx = await browser.newContext({ viewport });
    for (const path of paths) {
      const page = await ctx.newPage();
      const problems: string[] = [];
      page.on("console", (m) => m.type() === "error" && path !== "/nope/" && problems.push("console: " + m.text()));
      page.on("pageerror", (e) => problems.push("error: " + String(e)));
      page.on("request", (r) => new URL(r.url()).host !== new URL(BASE).host && !r.url().startsWith("data:") && problems.push("request to another site: " + r.url()));
      const res = await page.goto(BASE + path, { waitUntil: "networkidle" });
      if (path === "/nope/" ? res?.status() !== 404 : res?.status() !== 200) problems.push(`status ${res?.status()}`);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (overflow > 0) problems.push(`scrolls sideways by ${overflow}px`);
      const axe = await new AxeBuilder({ page }).analyze();
      for (const v of axe.violations) problems.push(`accessibility: ${v.id} (${v.impact}) x${v.nodes.length}: ${v.nodes[0]?.target}`);
      await page.screenshot({ path: `shots/${state}-${size}${path.replace(/\//g, "_")}.png`, fullPage: true });
      const name = `${state} ${size} ${path}`;
      if (problems.length) bad(name, [...new Set(problems.map((p) => p.slice(0, 300)))].join("\n"));
      else ok(name);
      await page.close();
    }
    await ctx.close();
  }
}

async function behave(browser: Browser) {
  const names = (page: import("playwright-core").Page) => page.$$eval("[data-index] tbody tr:not([hidden]) th", (els) => els.map((e) => e.textContent?.trim()));
  const check = (name: string, pass: boolean, detail: string) => (pass ? ok(name) : bad(name, detail));
  {
    const page = await (await browser.newContext()).newPage();
    await page.goto(BASE + "/");
    const newest = await names(page);
    check("home lists the 10 newest, latest first", newest.length === 10 && newest[0] === "The Bagel Vase", JSON.stringify(newest));
    await page.click('button[data-key="net"]');
    const rich = await names(page);
    check("sorts by most profitable", rich.length === 10 && rich[0] === "The Bagel Vase" && rich[1] === "Plant Labels", JSON.stringify(rich));
    await page.click('button[data-key="day"]');
    check("sorts back to newest", JSON.stringify(await names(page)) === JSON.stringify(newest), "order differs");
    await page.evaluate(() => {
      Object.defineProperty(navigator, "share", { value: undefined });
      Object.defineProperty(navigator, "clipboard", { value: { writeText: async (t: string) => void ((window as never as { copied: string }).copied = t) } });
    });
    await page.click("[data-share]");
    const said = await page.waitForFunction(() => document.querySelector("[data-share-label]")?.textContent === "Link copied", null, { timeout: 2000 }).then(() => true, () => false);
    const copied = await page.evaluate(() => (window as never as { copied: string }).copied);
    check("share copies the day's link", said && copied === "https://100daysofslop.com/projects/012-bagel-vase/", `copied=${copied} said=${said}`);
  }
  {
    // No share sheet and the clipboard refused: the address must appear so it can be copied by hand.
    const page = await (await browser.newContext()).newPage();
    await page.goto(BASE + "/projects/012-bagel-vase/");
    await page.evaluate(() => {
      Object.defineProperty(navigator, "share", { value: undefined });
      Object.defineProperty(navigator, "clipboard", { value: { writeText: async () => Promise.reject(new DOMException("no", "NotAllowedError")) } });
    });
    await page.click("[data-share]");
    const shown = await page.waitForSelector('input[aria-label="Link to copy"]', { timeout: 2000 }).then((el) => el.inputValue(), () => "");
    check("share shows the link when copying is blocked", shown === "https://100daysofslop.com/projects/012-bagel-vase/", `shown=${shown}`);

    // Short addresses, as Cloudflare serves them.
    const hop = async (from: string) => (await fetch(BASE + from, { redirect: "manual" })).headers.get("location");
    const [n, today] = [await hop("/12"), await hop("/today")];
    check("short addresses /12 and /today reach the day", n === "/projects/012-bagel-vase/" && today === "/projects/012-bagel-vase/", `/12 -> ${n}, /today -> ${today}`);

    // An update has its own page, its own share picture, and the day page links to it.
    await page.goto(BASE + "/projects/012-bagel-vase/2026-12-13-follow-up/");
    const og = await page.getAttribute('meta[property="og:image"]', "content");
    const title = await page.title();
    check("an update has its own title and share picture", /fifth vase/i.test(title) && /012-bagel-vase--2026-12-13-follow-up\.jpg\?v=/.test(og ?? ""), `${title} ${og}`);
    const img = await fetch(BASE + new URL(og ?? "", BASE).pathname + new URL(og ?? "", BASE).search);
    check("a versioned share picture address still loads", img.status === 200 && img.headers.get("content-type") === "image/jpeg", `status ${img.status}`);
  }
  {
    const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
    await page.goto(BASE + "/");
    check("no JavaScript: sort buttons are hidden", !(await page.isVisible("[data-sort]")), "sort buttons visible");
    check("no JavaScript: share is a normal link", /^https:\/\/x\.com\/intent\/post\?/.test((await page.getAttribute("[data-share]", "href")) ?? ""), "bad href");
    await page.goto(BASE + "/projects/");
    const links = await page.$$eval('[data-index] a[href^="/projects/"]', (a) => a.length);
    check("no JavaScript: /projects/ lists every project", links === 12, `${links} links`);
  }
}

async function browserTests() {
  mkdirSync("shots", { recursive: true });
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    for (const [state, env, paths] of [
      ["real", {}, ["/", "/about/", "/nope/"]],
      ["sample", { CONTENT_DIR: `./${FIXTURES}`, ALLOW_SAMPLE: "1" }, ["/", "/projects/", "/projects/012-bagel-vase/", "/projects/001-menu-fix/", "/projects/011-yard-sale-map/", "/projects/009-invoice-nag/", "/projects/012-bagel-vase/2026-12-13-follow-up/", "/updates/", "/about/"]],
    ] as const) {
      console.log(`Built site, ${state} content:`);
      const b = run("pnpm", ["build"], env);
      if (b.code) {
        bad(`${state} build`, b.out.slice(-600));
        continue;
      }
      ok(b.out.trim().split("\n").at(-1) ?? "");
      await serve(async () => {
        await audit(browser, state, [...paths]);
        if (state === "sample") await behave(browser);
      });
    }
  } finally {
    await browser.close();
    // Leave dist/ holding the real site, never the sample one.
    run("pnpm", ["exec", "astro", "build"]);
  }
}

if (only !== "browser") contentTests();
if (only !== "content") await browserTests();
console.log(failed ? `\n${failed} check(s) failed` : "\nAll checks passed");
process.exit(failed ? 1 : 0);
