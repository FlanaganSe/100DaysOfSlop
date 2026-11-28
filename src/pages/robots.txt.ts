import type { APIContext } from "astro";
export const GET = ({ site }: APIContext) => new Response(`User-agent: *\nAllow: /\n\nSitemap: ${new URL("/sitemap.xml", site)}\n`);
