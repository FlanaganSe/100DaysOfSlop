import tailwindcss from "@tailwindcss/vite";
import { defineConfig, fontProviders } from "astro/config";
import { SITE } from "./src/lib/site";

const font = (pkg: string, file: string) => `./node_modules/${pkg}/files/${file}.woff2`;

export default defineConfig({
  site: SITE.url,
  trailingSlash: "always",
  // Astro hashes every inline script and style at build time and writes the policy into each page.
  // static.cloudflareinsights.com is Cloudflare Web Analytics, which Cloudflare adds at the edge.
  // buttondown.com is where the email form posts when SITE.newsletter is set.
  security: {
    csp: {
      scriptDirective: { resources: ["'self'", "https://static.cloudflareinsights.com"] },
      directives: [
        "default-src 'self'",
        "img-src 'self' data:",
        "connect-src 'self' https://cloudflareinsights.com",
        "form-action 'self' https://buttondown.com",
        "base-uri 'self'",
        "object-src 'none'",
      ],
    },
  },
  // Astro's code highlighter writes inline style attributes, which the security policy blocks.
  // Code blocks are plain; they are styled in global.css.
  markdown: { syntaxHighlight: false },
  vite: { plugins: [tailwindcss()] },
  fonts: [
    {
      provider: fontProviders.local(),
      name: "DM Serif Display",
      cssVariable: "--font-dm-serif",
      fallbacks: ["Georgia", "serif"],
      options: { variants: [{ src: [font("@fontsource/dm-serif-display", "dm-serif-display-latin-400-normal")], weight: 400, style: "normal" }] },
    },
    {
      provider: fontProviders.local(),
      name: "Inter",
      cssVariable: "--font-inter",
      fallbacks: ["system-ui", "sans-serif"],
      options: { variants: [{ src: [font("@fontsource-variable/inter", "inter-latin-wght-normal")], weight: "100 900", style: "normal" }] },
    },
    {
      provider: fontProviders.local(),
      name: "IBM Plex Mono",
      cssVariable: "--font-plex-mono",
      fallbacks: ["ui-monospace", "monospace"],
      options: {
        variants: [
          { src: [font("@fontsource/ibm-plex-mono", "ibm-plex-mono-latin-500-normal")], weight: 500, style: "normal" },
          { src: [font("@fontsource/ibm-plex-mono", "ibm-plex-mono-latin-600-normal")], weight: 600, style: "normal" },
        ],
      },
    },
  ],
});
