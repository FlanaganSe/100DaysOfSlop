// Tells Bing, Yandex and the other IndexNow search engines which pages changed: `node scripts/indexnow.ts`.
// Run by the deploy workflow after the live check. Google does not use IndexNow; it reads the sitemap.
// Only pages changed in the last two days are sent, plus the front page, which is what the protocol asks for.
import { SITE } from "../src/lib/site.ts";

const origin = SITE.url;
const sitemap = await (await fetch(`${origin}/sitemap.xml`)).text();
const cutoff = Date.now() - 2 * 24 * 60 * 60 * 1000;
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>(?:<lastmod>([^<]+)<\/lastmod>)?/g)].filter((m) => m[1] === `${origin}/` || (m[2] && Date.parse(m[2]) >= cutoff)).map((m) => m[1] as string);
const key = await fetch(`${origin}/${SITE.indexNow}.txt`);
if (!key.ok || (await key.text()).trim() !== SITE.indexNow) {
  console.error(`indexnow: ${origin}/${SITE.indexNow}.txt is missing or wrong, so nothing was sent`);
  process.exit(1);
}
const res = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: new URL(origin).host, key: SITE.indexNow, keyLocation: `${origin}/${SITE.indexNow}.txt`, urlList: urls }),
});
console.log(`indexnow: sent ${urls.length} page(s), status ${res.status}`);
// 200 and 202 both mean accepted.
process.exit(res.status === 200 || res.status === 202 ? 0 : 1);
