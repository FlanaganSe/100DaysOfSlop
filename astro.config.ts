import tailwindcss from "@tailwindcss/vite";
import { defineConfig, fontProviders } from "astro/config";
import { readdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { SITE } from "./src/lib/site";

// Short addresses for saying out loud, printing on a label or putting in a video: /12 -> the day 12 page,
// /today -> the newest day. Written from the pages that were actually built, so drafts get none.
const shortLinks = {
  name: "short-links",
  hooks: {
    "astro:build:done": ({ dir }: { dir: URL }) => {
      const out = fileURLToPath(dir);
      let ids: string[] = [];
      try { ids = readdirSync(out + "projects", { withFileTypes: true }).filter((e) => e.isDirectory() && /^\d{3}-/.test(e.name)).map((e) => e.name).sort(); } catch {}
      const lines = ids.flatMap((id) => { const n = Number(id.slice(0, 3)); return [`/${n} /projects/${id}/ 301`, `/${n}/ /projects/${id}/ 301`]; });
      const last = ids.at(-1);
      if (last) lines.push(`/today /projects/${last}/ 302`, `/today/ /projects/${last}/ 302`);
      writeFileSync(out + "_redirects", lines.join("\n") + "\n");
    },
  },
};

const font = (pkg: string, file: string) => `./node_modules/${pkg}/files/${file}.woff2`;

export default defineConfig({
  site: SITE.url,
  trailingSlash: "always",
  // Astro hashes every inline script and style at build time and writes the policy into each page.
  // static.cloudflareinsights.com is Cloudflare Web Analytics, which Cloudflare adds at the edge.
  // The email form sends sign-ups to the address in SITE.newsletter, when one is set.
  security: {
    csp: {
      scriptDirective: { resources: ["'self'", "https://static.cloudflareinsights.com", "https://cloud.umami.is"] },
      directives: [
        "default-src 'self'",
        "img-src 'self' data:",
        `connect-src 'self' https://cloudflareinsights.com https://gateway.umami.is${SITE.newsletter ? ` ${new URL(SITE.newsletter).origin}` : ""}`,
        // Videos in a write-up. The no-cookie host sets nothing until the reader presses play.
        "frame-src https://www.youtube-nocookie.com",
        "form-action 'self'",
        "base-uri 'self'",
        "object-src 'none'",
      ],
    },
  },
  // Astro's code highlighter writes inline style attributes, which the security policy blocks.
  // Code blocks are plain; they are styled in global.css.
  markdown: { syntaxHighlight: false },
  integrations: [shortLinks],
  vite: { plugins: [tailwindcss()] },
  fonts: [
    {
      provider: fontProviders.local(),
      name: "Bricolage Grotesque",
      cssVariable: "--font-bricolage",
      fallbacks: ["system-ui", "sans-serif"],
      // The file with the optical-size axis, so the large headings draw tighter than the body text.
      options: { variants: [{ src: [font("@fontsource-variable/bricolage-grotesque", "bricolage-grotesque-latin-opsz-normal")], weight: "200 800", style: "normal" }] },
    },
    {
      provider: fontProviders.local(),
      name: "DM Mono",
      cssVariable: "--font-dm-mono",
      fallbacks: ["ui-monospace", "monospace"],
      options: {
        variants: [
          { src: [font("@fontsource/dm-mono", "dm-mono-latin-400-normal")], weight: 400, style: "normal" },
          { src: [font("@fontsource/dm-mono", "dm-mono-latin-500-normal")], weight: 500, style: "normal" },
        ],
      },
    },
  ],
});
