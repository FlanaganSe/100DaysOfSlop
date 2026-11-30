import { readFile } from "node:fs/promises";
import { Resvg } from "@resvg/resvg-js";
import satori from "satori";
import sharp from "sharp";
import { SITE } from "./site";
import { wordmark } from "./wordmark";

// Share images (the picture a link shows in a chat or feed), 1200 x 630.
// Satori reads .woff, not .woff2. Paths are relative to the project root, where astro build runs.
const font = (pkg: string, file: string) => readFile(`node_modules/@fontsource/${pkg}/files/${file}.woff`);
const fonts = Promise.all([
  font("bricolage-grotesque", "bricolage-grotesque-latin-400-normal"),
  font("bricolage-grotesque", "bricolage-grotesque-latin-600-normal"),
  font("bricolage-grotesque", "bricolage-grotesque-latin-800-normal"),
  font("dm-mono", "dm-mono-latin-500-normal"),
]).then(([sans, sansBold, sansBlack, mono]) => [
  { name: "Sans", data: sans!, weight: 400 as const, style: "normal" as const },
  { name: "Sans", data: sansBold!, weight: 600 as const, style: "normal" as const },
  { name: "Sans", data: sansBlack!, weight: 800 as const, style: "normal" as const },
  { name: "Mono", data: mono!, weight: 500 as const, style: "normal" as const },
]);

type Node = { type: string; props: Record<string, unknown> };
const h = (type: string, style: Record<string, unknown>, children?: unknown): Node => ({ type, props: { style: { display: "flex", ...style }, children } });
const img = (svg: string, width: number, height: number): Node => ({ type: "img", props: { src: `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`, width, height } });

const C = { ink: "#111318", paper: "#ffffff", blue: "#243fa9", muted: "#5c6470", profit: "#0f6b45", loss: "#b5341f", mark: "#ffe14d" };
const marks = { ink: C.ink, slop: C.blue };
const host = new URL(SITE.url).host;

async function toJpeg(tree: Node): Promise<Uint8Array<ArrayBuffer>> {
  const svg = await satori(tree as never, { width: 1200, height: 630, fonts: await fonts });
  // JPEG, not PNG: a card with a photo is about 370 KB as PNG, and WhatsApp drops previews over 600 KB.
  const png = new Resvg(svg).render().asPng();
  return new Uint8Array(await sharp(png).jpeg({ quality: 88, mozjpeg: true }).toBuffer());
}

/** The card for the site itself: the premise, the headline with its yellow mark, and how far along it is. */
export function renderSiteCard(progress?: string) {
  const big = { fontSize: 104, fontWeight: 800, lineHeight: 1, letterSpacing: -4.5 };
  return toJpeg(
    h("div", { width: 1200, height: 630, flexDirection: "column", justifyContent: "space-between", background: C.paper, color: C.ink, fontFamily: "Sans", padding: "52px 56px 48px", boxSizing: "border-box" }, [
      h("div", { flexDirection: "column" }, [
        h("div", { fontSize: 34, fontWeight: 600, letterSpacing: -0.6 }, SITE.tagline),
        h("div", { ...big, marginTop: 30 }, "Most of them will"),
        h("div", { alignItems: "center", marginTop: 6 }, [h("div", big, "probably"), h("div", { ...big, background: C.mark, padding: "0 16px 10px", marginLeft: 22, transform: "rotate(-1deg)" }, "lose money.")]),
      ]),
      h("div", { justifyContent: "space-between", alignItems: "flex-end" }, [img(wordmark(marks), 336, 60), h("div", { fontFamily: "Mono", fontSize: 26, color: C.muted }, progress ?? host)]),
    ]),
  );
}

export type DayCard = {
  /** The small line at the top: "DAY 12 OF 100". */
  label: string;
  headline: string;
  /** Two lines above the money: the first is quiet, the second is the point. */
  quiet?: string;
  loud?: string;
  net: string;
  netTone: "profit" | "loss" | "muted";
  coverPath: string;
};

/** The card for one day or one update: the sentence and the number on white, the picture filling the other side. */
export async function renderDayCard(card: DayCard) {
  const cover = "data:image/jpeg;base64," + (await sharp(card.coverPath).resize(540, 630, { fit: "cover", position: sharp.strategy.attention }).jpeg({ quality: 84 }).toBuffer()).toString("base64");
  const n = card.headline.length;
  const size = n > 70 ? 42 : n > 44 ? 50 : 58;
  // One line each: a long one is cut back to its first sentence, then to what fits.
  const clip = (t: string) => {
    const first = t.length > 44 ? (/^.*?[.!?](?=\s|$)/.exec(t)?.[0] ?? t) : t;
    return first.length > 44 ? first.slice(0, first.lastIndexOf(" ", 42)) + "…" : first;
  };
  return toJpeg(
    h("div", { width: 1200, height: 630, background: C.paper, color: C.ink, fontFamily: "Sans" }, [
      h("div", { width: 660, height: 630, flexDirection: "column", justifyContent: "space-between", padding: "52px 40px 48px 56px", boxSizing: "border-box" }, [
        h("div", { flexDirection: "column" }, [
          h("div", { fontSize: 24, fontWeight: 600 }, card.label),
          // "balance" keeps the last line from being one word on its own.
          h("div", { fontSize: size, fontWeight: 800, lineHeight: 1.04, letterSpacing: -2, marginTop: 18, textWrap: "balance" }, card.headline),
        ]),
        h("div", { flexDirection: "column", alignItems: "flex-start" }, [
          card.quiet ? h("div", { fontSize: 26, color: C.muted }, clip(card.quiet)) : null,
          card.loud ? h("div", { fontSize: 26, fontWeight: 600, background: C.mark, padding: "2px 10px 4px", marginTop: 6, transform: "rotate(-1deg)" }, clip(card.loud)) : null,
          h("div", { width: "100%", justifyContent: "space-between", alignItems: "flex-end", marginTop: 24 }, [
            h("div", { fontFamily: "Mono", fontSize: 68, letterSpacing: -3, lineHeight: 1, color: card.netTone === "muted" ? C.ink : C[card.netTone], whiteSpace: "nowrap" }, card.net),
            img(wordmark(marks), 236, 42),
          ]),
        ]),
      ]),
      { type: "img", props: { src: cover, width: 540, height: 630, style: { objectFit: "cover" } } },
    ]),
  );
}
