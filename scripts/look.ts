// Shows a draft day as it will look once published, without publishing it.
//   pnpm look 019-sticker-club
// Copies the site to a temporary folder, ships the draft there, runs the full build and its checks, and takes
// pictures of the page on a phone and a desktop, and of its share image. Nothing in this checkout changes but shots/.
import { spawnSync } from "node:child_process";
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, resolve } from "node:path";
import { chromium } from "playwright-core";

const [project] = process.argv.slice(2);
if (!project || !existsSync(`src/content/projects/${project}/index.md`)) {
  console.error(`look: no project folder "${project ?? ""}" in src/content/projects`);
  process.exit(1);
}
const copy = mkdtempSync(join(tmpdir(), "look-"));
const SKIP = new Set(["node_modules", "dist", ".git", ".astro", ".wrangler", ".test-tmp", "shots", "customers"]);
const run = (...args: string[]) => {
  const r = spawnSync("pnpm", args, { cwd: copy, encoding: "utf8", env: { ...process.env, NO_COLOR: "1" } });
  if (r.status !== 0) throw new Error(`${args.join(" ")} failed:\n${((r.stdout ?? "") + (r.stderr ?? "")).trim().split("\n").slice(-15).join("\n")}`);
};
try {
  cpSync(".", copy, { recursive: true, filter: (from) => !SKIP.has(from.split("/")[0]!) });
  symlinkSync(resolve("node_modules"), join(copy, "node_modules"));
  if (/^draft:\s*true\s*$/m.test(readFileSync(join(copy, `src/content/projects/${project}/index.md`), "utf8"))) run("-s", "ship", project);
  run("build");

  const dist = join(copy, "dist");
  const types: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml" };
  const server = createServer((req, res) => {
    let file = join(dist, new URL(req.url!, "http://x").pathname);
    if (!extname(file)) file = join(file, "index.html");
    if (!existsSync(file)) return void res.writeHead(404).end();
    res.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" }).end(readFileSync(file));
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const { port } = server.address() as { port: number };
  const browser = await chromium.launch({ channel: "chrome" });
  mkdirSync("shots", { recursive: true });
  try {
    for (const [name, width] of [["phone", 390], ["desktop", 1280]] as const) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
      await page.goto(`http://127.0.0.1:${port}/projects/${project}/`, { waitUntil: "load" });
      // Pictures further down load as they come into view.
      await page.evaluate(async () => {
        for (const img of document.images) img.loading = "eager";
        await Promise.all([...document.images].map((img) => img.decode().catch(() => {})));
      });
      await page.screenshot({ path: `shots/look-${project}-${name}.png`, fullPage: true });
      console.log(resolve(`shots/look-${project}-${name}.png`));
      await page.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
  copyFileSync(join(dist, `og/${project}.jpg`), `shots/look-${project}-share.jpg`);
  console.log(resolve(`shots/look-${project}-share.jpg`));
  console.log("look: this draft would publish as it is. Nothing was published.");
} catch (e) {
  console.error(`look: not ready to publish. ${(e as Error).message}`);
  process.exitCode = 1;
} finally {
  rmSync(copy, { recursive: true, force: true });
}
