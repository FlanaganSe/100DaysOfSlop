// The full test run: `pnpm test`. Needs Google Chrome installed.
//   1. Broken content must stop the build with a readable message.
//   2. The site is built twice (real content, then the sample projects in tests/fixtures), served the
//      way Cloudflare serves it, and opened on a phone and a desktop: no sideways scroll, no console
//      errors, no request to another site, no accessibility violations, sorting and sharing work,
//      and the pages still work with JavaScript off.
// Screenshots of every page land in shots/ for a human or an agent to look at.
import { spawn, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { AxeBuilder } from "@axe-core/playwright";
import { chromium, type Browser } from "playwright-core";

const FIXTURES = "tests/fixtures/projects";
const PORT = Number(process.env.TEST_PORT) || 8799;
const BASE = `http://localhost:${PORT}`;
const COUNTER = "https://cloud.umami.is/script.js";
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
const good = `---\ntitle: "Extra Day"\nsummary: "A project that exists only to test what happens when one of its files is wrong."\ntype: Test\npublishedAt: 2026-12-20T15:00:00Z\nurl: https://example.com/extra\nhours: 4\nguess: { text: "Nobody notices.", at: 2026-12-20T09:00:00Z }\ncover:\n  src: ./cover.jpg\n  alt: "A sample photo standing in for this project"\n---\n\n${body}\n`;
const cases: Case[] = [
  { name: "missing field", file: "013-extra/index.md", content: good.replace(/^summary:.*\n/m, ""), expect: /summary/ },
  { name: "unknown field", file: "013-extra/index.md", content: good.replace("type: Test", "type: Test\nsubtitle: nope"), expect: /subtitle/ },
  { name: "summary too long", file: "013-extra/index.md", content: good.replace(/summary: ".*"/, `summary: "${"word ".repeat(40)}"`), expect: /summary/ },
  { name: "bad date", file: "013-extra/index.md", content: good.replace("2026-12-20T15:00:00Z", "last tuesday"), expect: /publishedAt/ },
  { name: "bad folder name", file: "13_Extra/index.md", content: good, expect: /must look like 018-bagel-vase/ },
  { name: "duplicate day", file: "012-extra/index.md", content: good, expect: /day 12 is used by both/ },
  { name: "day out of range", file: "101-extra/index.md", content: good, expect: /day must be 1-100/ },
  { name: "missing cover photo", file: "013-extra/index.md", content: good.replace("./cover.jpg", "./not-there.jpg"), expect: /cover|not-there/ },
  { name: "published day without a cover", file: "013-extra/index.md", content: good.replace(/cover:\n.*\n.*\n/, ""), expect: /needs a cover photo/ },
  { name: "published day without an explicit link decision", file: "013-extra/index.md", content: good.replace(/^url:.*\n/m, ""), expect: /needs "url"/ },
  { name: "button label without a product link", file: "013-extra/index.md", content: good.replace(/^url:.*$/m, 'url: null\naction: "Buy the print"'), expect: /"action" needs a product link/ },
  { name: "published day with headings but no story", file: "013-extra/index.md", content: good.replace(body, `<!-- ${body} -->\n\n## What I made\n\n## Who I showed it to\n\n## What happened`), expect: /write-up is 0 words/ },
  { name: "published day without hours", file: "013-extra/index.md", content: good.replace(/^hours:.*\n/m, ""), expect: /needs "hours"/ },
  { name: "published day without a guess", file: "013-extra/index.md", content: good.replace(/^guess:.*\n/m, ""), expect: /needs "guess"/ },
  { name: "guess dated after publishing", file: "013-extra/index.md", content: good.replace("at: 2026-12-20T09:00:00Z", "at: 2026-12-21T09:00:00Z"), expect: /guess has to come first/ },
  { name: "published day with no date", file: "013-extra/index.md", content: good.replace(/^publishedAt:.*\n/m, ""), expect: /no publishedAt/ },
  { name: "metrics without a project", file: "013-ghost/metrics.json", content: `{"readings":[]}`, expect: /has no index\.md beside it/ },
  { name: "ledger without a project", file: "013-ghost/ledger.json", content: `{"entries":[]}`, expect: /has no index\.md beside it/ },
  { name: "cents not a whole number", file: "001-menu-fix/ledger.json", edit: ["1400", "12.5"], expect: /cents/ },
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
    if (c.file.endsWith("index.md")) cpSync(join(FIXTURES, "001-menu-fix/cover.jpg"), join(target, "../cover.jpg"));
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
    const starter = run("node", ["scripts/new-day.ts", "unfinished-draft", "Unfinished Draft"], { CONTENT_DIR: `./${dir}` });
    if (starter.code) bad("create unfinished draft", starter.out);
    const out = join(root, "draft", "dist");
    const r = run("pnpm", ["exec", "astro", "build", "--force", "--outDir", out], { CONTENT_DIR: `./${dir}`, NO_COLOR: "1" });
    const hits = run("grep", ["-rli", "-e", "secret-thing", "-e", "Secret Thing", "-e", "unfinished-draft", "-e", "Unfinished Draft", out]).out.trim();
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
    if (!/^headline:/m.test(draft) || !/at: "TODO/.test(draft)) bad("starter prompts for a headline and the real prediction time", draft);
    else ok("starter prompts for a headline and the real prediction time");
    const noCover = run("node", ["scripts/ship.ts", "013-cli-test"], env);
    if (noCover.code === 0 || !/no cover photo/.test(noCover.out)) bad("ship says how to add the cover photo", noCover.out);
    else ok("ship says how to add the cover photo");
    const withCover = draft.replace(/^# cover:.*$/m, 'cover: { src: ./cover.jpg, alt: "A phone showing the map" }');
    writeFileSync(join(dir, "013-cli-test/index.md"), withCover);
    const early = run("node", ["scripts/ship.ts", "013-cli-test"], env);
    if (early.code === 0 || !/TODO/.test(early.out)) bad("ship refuses a draft with TODOs", early.out);
    else ok("ship refuses a draft with TODOs");
    const filled = withCover.replace(/^headline:.*$/m, 'headline: "Can a free map earn enough from ads?"')
      .replace(/^summary:.*$/m, 'summary: "A free map of local sales. I want to see whether ads can cover the hosting."')
      .replace('type: "TODO"', "type: Test").replace('where: "TODO"', "where: Etsy").replace(/^# url:.*$/m, "url: null")
      .replace(/^# guess:.*$/m, 'guess: { text: "Ten visitors.", at: "2026-01-01T14:00:00Z" }');
    writeFileSync(join(dir, "013-cli-test/index.md"), filled);
    const noHours = run("node", ["scripts/ship.ts", "013-cli-test"], env);
    if (noHours.code === 0 || !/hours/.test(noHours.out)) bad("ship refuses a day with no hours", noHours.out);
    else ok("ship refuses a day with no hours");
    writeFileSync(join(dir, "013-cli-test/index.md"), readFileSync(join(dir, "013-cli-test/index.md"), "utf8").replace(/^# hours: 0$/m, "hours: 3"));
    const before = Date.now();
    const shipped = run("node", ["scripts/ship.ts", "013-cli-test"], env);
    const after = readFileSync(join(dir, "013-cli-test/index.md"), "utf8");
    const at = Date.parse(/publishedAt: (\S+)/.exec(after)?.[1] ?? "");
    if (!/no AI guess/.test(shipped.out)) bad("ship says when the AI's guess is missing", shipped.out);
    else ok("ship says when the AI's guess is missing");
    const kit = run("node", ["scripts/kit.ts", "013-cli-test"], env);
    if (kit.code || !kit.out.includes("/projects/013-cli-test/?utm_source=youtube&utm_campaign=day-013") || !kit.out.includes("Can a free map earn enough from ads?")) bad("kit prints the title and tagged links", kit.out);
    else ok("kit prints the title and tagged links");
    const readme = join(root, "cli", "README.md");
    writeFileSync(readme, "Top\n<!-- days:start -->\nold\n<!-- days:end -->\nBottom\n");
    run("node", ["scripts/readme.ts"], { ...env, README_FILE: readme });
    const listed = readFileSync(readme, "utf8");
    if (!/^Top\n/.test(listed) || !/Bottom\n$/.test(listed) || /\nold\n/.test(listed) || (listed.match(/^- Day /gm) ?? []).length !== 13) bad("readme lists every published day and keeps the rest", listed);
    else ok("readme lists every published day and keeps the rest");
    if (shipped.code || /draft/.test(after) || !(at >= before - 1000 && at <= Date.now())) bad("ship stamps the date at publish time", shipped.out + after);
    else ok("ship stamps the date at publish time");
    const again = run("node", ["scripts/ship.ts", "013-cli-test"], env);
    if (again.code === 0) bad("ship refuses a page that is already published", again.out);
    else ok("ship refuses a page that is already published");

    const led = (...a: string[]) => run("node", ["scripts/ledger.ts", "011-bagel-vase", ...a], env);
    const count = () => (JSON.parse(readFileSync(join(dir, "011-bagel-vase/ledger.json"), "utf8")) as { entries: unknown[] }).entries.length;
    const n = count();
    const sale = led("earned", "24", "One vase on Etsy", "--source", "etsy", "--ref", "order-77");
    const repeat = led("earned", "24", "One vase on Etsy", "--source", "etsy", "--ref", "order-77");
    const fee = led("spent", "2.10", "Etsy fee", "--source", "etsy", "--ref", "order-77");
    const fee2 = led("spent", "2.10", "Etsy fee", "--source", "etsy", "--ref", "order-77-fee", "--category", "fees");
    if (sale.code || repeat.code || count() !== n + 2) bad("ledger: the same entry twice is added once", sale.out + repeat.out);
    else ok("ledger: the same entry twice is added once");
    const over = run("node", ["scripts/ledger.ts", "000-day-zero", "spent", "9", "The email tool, first month", "--category", "infra"], env);
    if (over.code) bad("ledger: running costs go in the day-zero folder", over.out);
    else ok("ledger: running costs go in the day-zero folder");
    if (fee.code === 0 || !/already used by a different entry/.test(fee.out) || fee2.code) bad("ledger: a fee under its sale's ref is refused, not dropped", fee.out + fee2.out);
    else ok("ledger: a fee under its sale's ref is refused, not dropped");
    const badCat = led("spent", "5", "Bad cat", "--category", "bogus");
    if (badCat.code === 0 || !/--category must be one of/.test(badCat.out)) bad("ledger: rejects unknown category", badCat.out);
    else ok("ledger: rejects unknown category");

    // Promote a privately pre-staged folder with historical ledger entries, then run portfolio brief.
    const staged = join(root, "cli", "staged-widget");
    mkdirSync(staged, { recursive: true });
    const threeDaysAgo = new Date(Date.now() - 3 * 86_400_000).toISOString();
    writeFileSync(join(staged, "ledger.json"), JSON.stringify({ entries: [{ at: threeDaysAgo, kind: "spent", cents: 15000, note: "Test search ads", source: "google-ads", category: "ads" }] }));
    const promoted = run("node", ["scripts/promote.ts", staged, "Staged Widget"], env);
    const promotedMd = existsSync(join(dir, "014-staged-widget/index.md")) ? readFileSync(join(dir, "014-staged-widget/index.md"), "utf8") : "";
    const promotedLedger = existsSync(join(dir, "014-staged-widget/ledger.json")) ? readFileSync(join(dir, "014-staged-widget/ledger.json"), "utf8") : "";
    if (promoted.code || !/preStagedDays: 3/.test(promotedMd) || !/"category":\s*"ads"/.test(promotedLedger)) bad("promote: imports staged ledger and computes preStagedDays", promoted.out + promotedMd);
    else ok("promote: imports staged ledger and computes preStagedDays");
    const port = run("node", ["scripts/portfolio.ts"], env);
    if (port.code || !/Spent: \$/.test(port.out) || !/WIP lanes:/.test(port.out)) bad("portfolio: prints totals, tiers and WIP lanes", port.out);
    else ok("portfolio: prints totals, tiers and WIP lanes");
  }
  {
    // A dated outcome is news in its own right. Real entries can balance; an empty ledger cannot.
    const dir = join(root, "balance", "projects");
    const id = "009-yard-sale-map";
    const project = join(dir, id);
    cpSync(join(FIXTURES, id), project, { recursive: true });
    const file = join(project, "index.md");
    const original = readFileSync(file, "utf8");
    writeFileSync(file, original.replace(/^outcome:.*\n/m, ""));
    const at = "2026-12-09T21:00:00Z";
    writeFileSync(join(project, "ledger.json"), JSON.stringify({ entries: [
      { at, kind: "spent", cents: 100, note: "Map hosting" },
      { at, kind: "earned", cents: 100, note: "Final ad earnings" },
    ] }));
    const out = join(root, "balance", "dist");
    const build = () => run("pnpm", ["exec", "astro", "build", "--force", "--outDir", out], { CONTENT_DIR: `./${dir}` });
    const page = () => readFileSync(join(out, "projects", id, "index.html"), "utf8");
    const card = () => /property="og:image" content="([^"]+)"/.exec(page())?.[1];
    const before = build();
    const oldCard = !before.code && card();
    writeFileSync(file, original);
    const after = build();
    if (before.code || after.code) bad("build the financial result before and after the outcome", before.out + after.out);
    else {
      const home = readFileSync(join(out, "index.html"), "utf8");
      if (!home.includes("1 broke even")) bad("matching recorded income and costs break even", "tally missing");
      else ok("matching recorded income and costs break even");
      if (!page().includes('property="article:modified_time" content="2026-12-10T15:02:00.000Z"') || !oldCard || !card() || oldCard === card()) bad("an outcome alone updates the page date and share image URL", String(card()));
      else ok("an outcome alone updates the page date and share image URL");
      const beforeTitleCard = card();
      writeFileSync(file, original.replace(/^title:.*$/m, 'title: "Yard Sale Map v2"'));
      const retitled = build();
      if (retitled.code || !beforeTitleCard || !card() || beforeTitleCard === card()) bad("a title/headline edit busts the share image URL", `${beforeTitleCard} -> ${card()}`);
      else ok("a title/headline edit busts the share image URL");
    }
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
      // The one script from elsewhere is the visitor counter. It records nothing here: it only counts on the real domain.
      page.on("request", (r) => new URL(r.url()).host !== new URL(BASE).host && !r.url().startsWith("data:") && r.url() !== COUNTER && problems.push("request to another site: " + r.url()));
      const res = await page.goto(BASE + path, { waitUntil: "networkidle" });
      if (path === "/nope/" ? res?.status() !== 404 : res?.status() !== 200) problems.push(`status ${res?.status()}`);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (overflow > 0) problems.push(`scrolls sideways by ${overflow}px`);
      if (path === "/") {
        await page.evaluate(() => document.fonts.ready);
        const board = page.locator("[data-board]");
        if (await page.locator("main > section:has(h1) + [data-board]").count() !== 1)
          problems.push("the calendar is not directly after the intro");
        const cells = board.locator(size === "desktop" ? "ol ol > li" : '[data-board-small] > *');
        const grid = await cells.evaluateAll((els) => {
          const rects = els.map((e) => e.getBoundingClientRect());
          return rects.length === 100 && rects.every((r) => r.width >= 24 && r.height >= 24) &&
            new Set(rects.map((r) => Math.round(r.x))).size === 10 && new Set(rects.map((r) => Math.round(r.y))).size === 10;
        });
        if (!grid) problems.push("the calendar does not show ten rows of ten full-sized doors");
        const published = await board.locator("a[data-tile]").evaluateAll((els) => els.map((e) => Number(e.getAttribute("data-tile"))));
        if (!await cells.evaluateAll((els, days) => els.every((e, i) => days.includes(i + 1) || parseInt(e.textContent!.trim(), 10) === i + 1), published))
          problems.push("an unopened day is missing its number");
        if (grid && !published.length) {
          const bottom = await cells.last().evaluate((e) => e.getBoundingClientRect().bottom);
          if (bottom > viewport.height) problems.push(`the prelaunch calendar ends below the first screen at ${bottom}px`);
        }
        if (size === "desktop" && await board.getByRole("listitem").filter({ hasNot: page.getByRole("link") }).count())
          problems.push("the board announces empty squares");
        if (state === "day-one" || state === "sample") {
          const headline = page.locator("#today a");
          const expected = state === "day-one" ? "I rewrote a taqueria’s menu and offered it for $40" : "I built an app that nags your clients until they pay you";
          const readDay = board.locator("header a");
          const bounds = await readDay.boundingBox();
          if (await headline.innerText() !== expected || !(await readDay.innerText()).includes(expected) ||
              !bounds || bounds.y + bounds.height > viewport.height || await readDay.getAttribute("href") !== await headline.getAttribute("href"))
            problems.push("the calendar has no first-screen headline link to the latest story");
        }
      }
      if (state === "sample" && path === "/" && !await page.locator('section[aria-labelledby="news"] a[href="/updates/"]').isVisible())
        problems.push("the latest follow-up has no path to all updates");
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
  const names = (page: import("playwright-core").Page) => page.$$eval("[data-index] tbody tr:not([hidden]) th a", (els) => els.map((e) => e.textContent?.trim()));
  const check = (name: string, pass: boolean, detail: string) => (pass ? ok(name) : bad(name, detail));
  const DAY = "/projects/012-invoice-nag/";
  const SHORT = "https://100daysofslop.com/12";
  const fakeClipboard = (page: import("playwright-core").Page, works: boolean) =>
    page.evaluate((works) => {
      Object.defineProperty(navigator, "share", { value: undefined });
      Object.defineProperty(navigator, "clipboard", { value: { writeText: async (t: string) => (works ? void ((window as never as { copied: string }).copied = t) : Promise.reject(new DOMException("no", "NotAllowedError"))) } });
    }, works);
  {
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
    await page.goto(BASE + "/projects/");
    const newest = await names(page);
    check("the list of days has all 12, latest first", newest.length === 12 && newest[0] === "Invoice Nag" && newest[11] === "Menu Fix", JSON.stringify(newest));
    await page.click('button[data-key="most"]');
    const rich = await names(page);
    check("sorts by made the most", rich.length === 12 && rich[0] === "Tab Nap" && rich[1] === "Invoice Nag", JSON.stringify(rich));
    await page.click('button[data-key="least"]');
    const poor = await names(page);
    check("sorts by lost the most", poor.length === 12 && poor[0] === "Menu Fix" && poor[1] === "Portwho", JSON.stringify(poor));
    await page.click('button[data-key="newest"]');
    check("sorts back to newest", JSON.stringify(await names(page)) === JSON.stringify(newest), "order differs");

    await page.goto(BASE + "/");
    const score = (await page.$eval("[data-score]", (e) => e.textContent ?? "")).replace(/\s+/g, " ");
    const tally = (await page.$eval("[data-tally]", (e) => e.textContent ?? "")).replace(/\s+/g, " ");
    check("the scoreboard counts every day and the running costs", /Day 12 of 100/.test(score) && score.includes("\u2212$88.14") && /\$149 made, \$237\.14 spent, and 67 hours/.test(score) && /4 made money, 6 lost money, 2 waiting on numbers/.test(tally) && tally.includes("\u2212$74.12"), `${score} | ${tally}`);
    const tiles = await page.$$eval("[data-board] a[data-tile]", (els) => els.filter((e) => e.checkVisibility()).map((e) => `${e.getAttribute("data-tile")} ${e.getAttribute("href")} ${e.getBoundingClientRect().height}`));
    const squares = await page.$$eval("[data-board] ol ol > li", (els) => els.filter((e) => e.checkVisibility()).length);
    check("the board has 100 squares and a tile linking to each of the 12 days", squares === 100 && tiles.length === 12 && tiles[11]!.startsWith("12 /projects/012-invoice-nag/") && tiles.every((t) => Number(t.split(" ")[2]) >= 24), `${squares} squares; ${tiles.join(" | ")}`);
    const receipt = (await page.$eval("[data-receipt]", (e) => e.textContent ?? "")).replace(/\s+/g, " ");
    check("the front page receipt adds up to the latest day", /Day 12 receipt/.test(receipt) && receipt.includes("+$14.88"), receipt);

    await page.goto(BASE + "/projects/009-yard-sale-map/");
    const map = await page.locator("main").innerText();
    check("usage can be reported before any money is recorded", map.includes("9, and most were me.") && map.includes("Nothing in or out yet.") && !map.includes("$0 made"), map);

    await page.goto(BASE + "/projects/010-portwho/");
    const portwho = await page.locator("main").innerText();
    const hasFacade = (await page.locator("[data-yt-facade]").count()) === 1;
    check("day page renders pitchedBy credit and zero-bloat YouTube facade", portwho.includes("Pitched by u/portwatcher") && hasFacade, `facade=${hasFacade}`);

    await page.goto(BASE + DAY);
    await fakeClipboard(page, true);
    await page.click("a[data-share]");
    const said = await page.waitForFunction(() => document.querySelector("a[data-share] [data-share-label]")?.textContent === "Link copied", null, { timeout: 2000 }).then(() => true, () => false);
    const copied = await page.evaluate(() => (window as never as { copied: string }).copied);
    check("share copies the day's short link", said && copied === SHORT, `copied=${copied} said=${said}`);
    await page.evaluate(() => ((window as never as { copied: string }).copied = ""));
    await page.click("button[data-copy]");
    const again = await page.waitForFunction(() => (window as never as { copied: string }).copied !== "", null, { timeout: 2000 }).then(() => page.evaluate(() => (window as never as { copied: string }).copied), () => "");
    check("the Copy button copies the short link", again === SHORT, `copied=${again}`);
    const fold = await page.$eval('a[data-umami-event="product"]', (a) => a.getBoundingClientRect().bottom);
    check("the product button is on the first screen", fold < 900, `bottom at ${fold}px`);
  }
  {
    // No share sheet and the clipboard refused: the address must be there to copy by hand.
    const page = await (await browser.newContext()).newPage();
    await page.goto(BASE + DAY);
    await fakeClipboard(page, false);
    await page.click("a[data-share]");
    const shown = await page.waitForSelector('input[aria-label="Link to copy"]', { timeout: 2000 }).then((el) => el.inputValue(), () => "");
    check("share shows the link when copying is blocked", shown === SHORT, `shown=${shown}`);
    await page.click("button[data-copy]");
    const picked = await page.waitForFunction(() => String(getSelection()) !== "", null, { timeout: 2000 }).then(() => page.evaluate(() => String(getSelection())), () => "");
    check("the Copy button selects the address when copying is blocked", picked === "100daysofslop.com/12", `selected=${picked}`);

    // Short addresses, as Cloudflare serves them: permanent 301 for /12, non-cached 302 for /today.
    const [r12, rToday, rLlms, rMd] = await Promise.all([
      fetch(BASE + "/12", { redirect: "manual" }),
      fetch(BASE + "/today", { redirect: "manual" }),
      fetch(BASE + "/llms.txt"),
      fetch(BASE + "/projects/012-invoice-nag.md"),
    ]);
    check("short addresses /12 (301) and /today (302, no-store) reach the day", r12.status === 301 && r12.headers.get("location") === DAY && rToday.status === 302 && rToday.headers.get("location") === DAY && /no-store/i.test(rToday.headers.get("cache-control") ?? ""), `/12 ${r12.status}->${r12.headers.get("location")}, /today ${rToday.status}->${rToday.headers.get("location")} cc=${rToday.headers.get("cache-control")}`);
    check("llms.txt and per-day Markdown twin load with noindex", rLlms.status === 200 && rLlms.headers.get("x-robots-tag") === "noindex" && rMd.status === 200 && rMd.headers.get("x-robots-tag") === "noindex" && (await rMd.text()).includes("# Day 12:"), `llms=${rLlms.status}/${rLlms.headers.get("x-robots-tag")} md=${rMd.status}/${rMd.headers.get("x-robots-tag")}`);

    // An update has its own page, its own share picture, and the day page links to it.
    await page.goto(BASE + DAY + "2026-12-13-follow-up/");
    const og = await page.getAttribute('meta[property="og:image"]', "content");
    const title = await page.title();
    const description = await page.getAttribute('meta[name="description"]', "content");
    const ld = await page.locator('script[type="application/ld+json"]').first().evaluate((s) => JSON.parse(s.textContent!));
    const article = ld["@graph"] ? ld["@graph"][0] : ld;
    const imgs: string[] = Array.isArray(article.image) ? article.image : [article.image];
    check("the update preview names the new event and identifies clean cover photos", Boolean(description?.includes(article.headline) && article.description === description && imgs.length === 3 && imgs.every((u) => new URL(u).pathname.startsWith("/_astro/") && u !== og)), String(description));
    check("an update has its own title and share picture", /client paid on email four/i.test(title) && /012-invoice-nag--2026-12-13-follow-up\.jpg\?v=/.test(og ?? ""), `${title} ${og}`);
    const img = await fetch(BASE + new URL(og ?? "", BASE).pathname + new URL(og ?? "", BASE).search);
    check("a versioned share picture address still loads", img.status === 200 && img.headers.get("content-type") === "image/jpeg", `status ${img.status}`);

    // A long ledger folds, and opens.
    await page.goto(BASE + "/projects/008-tape-deck/");
    const before = await page.$$eval("#money tr", (r) => r.filter((x) => x.checkVisibility()).length);
    await page.click("#money summary");
    const after = await page.$$eval("#money tr", (r) => r.filter((x) => x.checkVisibility()).length);
    check("a long ledger shows three entries, then all of them", before === 3 && after === 9, `${before} then ${after}`);
  }
  {
    const page = await (await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1280, height: 900 } })).newPage();
    await page.goto(BASE + "/projects/");
    check("no JavaScript: sort buttons are hidden", !(await page.isVisible("[data-sort]")), "sort buttons visible");
    await page.goto(BASE + "/");
    check("no JavaScript: the board still links to every day", (await page.$$eval("[data-board] a[data-tile]", (a) => a.length)) === 12, "tiles missing");
    await page.goto(BASE + DAY);
    check("no JavaScript: share is a normal link", /^https:\/\/x\.com\/intent\/post\?/.test((await page.getAttribute("a[data-share]", "href")) ?? ""), "bad href");
    check("no JavaScript: the address is shown and the Copy button is not", !(await page.isVisible("button[data-copy]")) && (await page.textContent("[data-share-address]")) === "100daysofslop.com/12", "copy button visible or address missing");
    await page.goto(BASE + "/solo-businesses/");
    check("no JavaScript: the solo business table shows and the game doesn't", (await page.$$eval("[data-row]", (a) => a.length)) > 200 && !(await page.isVisible("[data-game]")) && !(await page.isVisible("[data-find]")), "table missing or game visible");
    await page.goto(BASE + "/projects/");
    const links = await page.$$eval('[data-index] a[href^="/projects/"]', (a) => a.length);
    check("no JavaScript: /projects/ lists every day", links === 12, `${links} links`);
  }
}

// One project has a write-up but no public product link. It can accrue hours beyond its first day.
function dayOne() {
  const dir = ".test-tmp/day-one/projects";
  rmSync(".test-tmp", { recursive: true, force: true });
  for (const f of ["000-day-zero", "001-menu-fix"]) cpSync(join(FIXTURES, f), join(dir, f), { recursive: true });
  rmSync(join(dir, "001-menu-fix/updates"), { recursive: true });
  const file = join(dir, "001-menu-fix/index.md");
  writeFileSync(file, readFileSync(file, "utf8").replace(/^outcome:.*\n/m, "").replace(/^url:.*$/m, "url: null").replace(/^action:.*\n/m, "").replace(/^hours:.*$/m, "hours: 26").replace(/^publishedAt:.*$/m, `publishedAt: ${new Date(Date.now() - 86_400_000).toISOString()}`));
  return `./${dir}`;
}

async function browserTests() {
  mkdirSync("shots", { recursive: true });
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    for (const [state, env, paths] of [
      ["real", {}, ["/", "/about/", "/pitch/", "/solo-businesses/", "/second-try/", "/nope/"]],
      ["day-one", { CONTENT_DIR: dayOne(), ALLOW_SAMPLE: "1" }, ["/", "/projects/", "/projects/001-menu-fix/"]],
      ["sample", { CONTENT_DIR: `./${FIXTURES}`, ALLOW_SAMPLE: "1" }, ["/", "/projects/", "/projects/012-invoice-nag/", "/projects/011-bagel-vase/", "/projects/010-portwho/", "/projects/009-yard-sale-map/", "/projects/008-tape-deck/", "/projects/012-invoice-nag/2026-12-13-follow-up/", "/updates/", "/about/", "/pitch/"]],
    ] as const) {
      console.log(`Built site, ${state} content:`);
      const b = run("pnpm", ["build"], env);
      if (b.code) {
        bad(`${state} build`, b.out.slice(-600));
        continue;
      }
      ok(b.out.trim().split("\n").at(-1) ?? "");
      await serve(async () => {
        if (state !== "real") {
          const first = "/projects/001-menu-fix/";
          const product = "https://example.com/menu-fix";
          const linked = state === "sample"; // Same project, now with a public destination.
          const [page, feed, sitemap] = await Promise.all([first, "/rss.xml", "/sitemap.xml"].map(async (path) => (await fetch(BASE + path)).text()));
          const data = await (await fetch(BASE + "/data.json")).json();
          const day = data.projects.find((p: { day: number }) => p.day === 1);
          if (!page.includes(`rel="canonical" href="${data.url.replace(/\/$/, "")}${first}"`) || !feed.includes(first) || !sitemap.includes(first) ||
              page.includes('data-umami-event="product"') !== linked || feed.includes(product) !== linked ||
              (linked ? day?.productUrl !== product : day?.productUrl !== null || day?.hours !== 26 || !page.includes("Nothing to link to yet.")))
            bad(`${state}: a day can have a public story before its product, at the same address after release`, first);
          else ok(`${state}: correct product link, hours, feed and canonical story address`);
        }
        if (state === "sample") {
          const [hub, inHub, outside] = await Promise.all(["/through/etsy/", "/projects/011-bagel-vase/", "/projects/012-invoice-nag/"].map(async (path) => (await fetch(BASE + path)).text()));
          if (!hub.includes("Can you make money on Etsy?") || !inHub.includes('href="/through/etsy/"') || outside.includes("/through/") || !inHub.includes("Read what I said in the video") || outside.includes("Read what I said in the video"))
            bad("three days in one place get a shared page, and a transcript shows only where there is one", "/through/etsy/");
          else ok("three days in one place get a shared page, and a transcript shows only where there is one");
        }
        if (state === "day-one") {
          const page = await (await browser.newContext()).newPage();
          await page.goto(BASE + "/projects/001-menu-fix/");
          await page.click('[data-bet] button[data-pick="no"]');
          const said = await page.locator("[data-bet]").innerText();
          await page.reload();
          const kept = await page.locator("[data-bet]").innerText();
          if (!said.includes("You said no.") || !kept.includes("You said no.") || await page.locator("[data-bet] button").first().isVisible()) bad("a reader can bet once on a new day, and the page remembers it", `${said} | ${kept}`);
          else ok("a reader can bet once on a new day, and the page remembers it");
          await page.close();
        }
        await audit(browser, state, [...paths]);
        if (state === "sample") await behave(browser);
      });
    }
  } finally {
    await browser.close();
    // Leave dist/ holding the real site, never the sample one.
    run("pnpm", ["exec", "astro", "build"]);
    rmSync(".test-tmp", { recursive: true, force: true });
  }
}

if (only !== "browser") contentTests();
if (only !== "content") await browserTests();
console.log(failed ? `\n${failed} check(s) failed` : "\nAll checks passed");
process.exit(failed ? 1 : 0);
