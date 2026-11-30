import { SITE } from "../lib/site";
export const GET = () =>
  new Response(
    JSON.stringify({
      name: SITE.name,
      short_name: "Slop",
      start_url: "/",
      display: "browser",
      background_color: "#ffffff",
      theme_color: "#111318",
      icons: [
        { src: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
        { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      ],
    }),
    { headers: { "Content-Type": "application/manifest+json" } },
  );
