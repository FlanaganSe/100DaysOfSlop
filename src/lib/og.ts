import { readFile } from "node:fs/promises";
import { Resvg } from "@resvg/resvg-js";
import satori from "satori";
import sharp from "sharp";
import { SITE } from "./site";
import { daysOfMark, slopMark, wordmark } from "./wordmark";

// Share images (the picture a link shows in a chat or feed), 1200 x 630.
// Satori reads .woff, not .woff2. Paths are relative to the project root, where astro build runs.
const font = (pkg: string, file: string) => readFile(`node_modules/@fontsource/${pkg}/files/${file}.woff`);
const fonts = Promise.all([
  font("dm-serif-display", "dm-serif-display-latin-400-normal"),
  font("inter", "inter-latin-400-normal"),
  font("inter", "inter-latin-600-normal"),
  font("ibm-plex-mono", "ibm-plex-mono-latin-500-normal"),
]).then(([serif, sans, sansBold, mono]) => [
  { name: "Serif", data: serif!, weight: 400 as const, style: "normal" as const },
  { name: "Sans", data: sans!, weight: 400 as const, style: "normal" as const },
  { name: "Sans", data: sansBold!, weight: 600 as const, style: "normal" as const },
  { name: "Mono", data: mono!, weight: 500 as const, style: "normal" as const },
]);

type Node = { type: string; props: Record<string, unknown> };
const h = (type: string, style: Record<string, unknown>, children?: unknown): Node => ({ type, props: { style: { display: "flex", ...style }, children } });
const img = (svg: string, width: number, height: number): Node => ({ type: "img", props: { src: `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`, width, height } });

const C = { ink: "#161d2b", paper: "#fcfcfa", blue: "#243fa9", wash: "#e5ebff", muted: "#546174", onInk: "#a9b3c6", profit: "#7fd9a8", loss: "#f0a78c", slopOnInk: "#9db1ff" };
const label = { fontFamily: "Mono", fontSize: 20, letterSpacing: 1.6 };
const host = new URL(SITE.url).host;

async function toJpeg(tree: Node): Promise<Uint8Array<ArrayBuffer>> {
  const svg = await satori(tree as never, { width: 1200, height: 630, fonts: await fonts });
  // JPEG, not PNG: a card with a photo is about 370 KB as PNG, and WhatsApp drops previews over 600 KB.
  const png = new Resvg(svg).render().asPng();
  return new Uint8Array(await sharp(png).jpeg({ quality: 88, mozjpeg: true }).toBuffer());
}

/** The card for the site itself: the big slipped "Slop". */
export function renderSiteCard(progress?: string) {
  const marks = { ink: C.ink, slop: C.blue };
  return toJpeg(
    h("div", { width: 1200, height: 630, flexDirection: "column", justifyContent: "space-between", background: C.paper, color: C.ink, fontFamily: "Sans", padding: "44px 52px 40px", boxSizing: "border-box" }, [
      h("div", { justifyContent: "space-between", alignItems: "flex-start" }, [
        h("div", { flexDirection: "column" }, [img(daysOfMark(marks), 475, 122), h("div", { marginTop: 14, marginLeft: 16 }, [img(slopMark(marks), 559, 342)])]),
        h("div", { flexDirection: "column", width: 330, marginTop: 30 }, [
          h("div", { ...label, color: C.blue }, (progress ?? host).toUpperCase()),
          h("div", { borderTop: `2px solid ${C.blue}`, marginTop: 170, paddingTop: 22, fontSize: 38, fontWeight: 600, lineHeight: 1.1, letterSpacing: -1 }, "One new thing a day for 100 days."),
        ]),
      ]),
      h("div", { borderTop: `2px solid ${C.ink}`, paddingTop: 16, fontSize: 30, justifyContent: "space-between" }, [h("div", {}, "I post what each one cost and what it made."), progress ? h("div", { ...label, color: C.muted, alignSelf: "center" }, host.toUpperCase()) : null]),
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

/** The card for one day or one update: the sentence and the number on the dark side, the picture on the other. */
export async function renderDayCard(card: DayCard) {
  const cover = "data:image/jpeg;base64," + (await sharp(card.coverPath).resize(464, 490, { fit: "cover", position: "left top" }).jpeg({ quality: 84 }).toBuffer()).toString("base64");
  const n = card.headline.length;
  const size = n > 70 ? 42 : n > 44 ? 50 : 58;
  // One line each: a long one is cut back to its first sentence, then to what fits.
  const clip = (t: string) => {
    const first = t.length > 46 ? (/^.*?[.!?](?=\s|$)/.exec(t)?.[0] ?? t) : t;
    return first.length > 46 ? first.slice(0, first.lastIndexOf(" ", 44)) + "…" : first;
  };
  return toJpeg(
    h("div", { width: 1200, height: 630, background: C.ink, color: "#fff", fontFamily: "Sans" }, [
      h("div", { width: 700, height: 630, flexDirection: "column", justifyContent: "space-between", padding: "52px 44px 48px 56px", boxSizing: "border-box" }, [
        h("div", { flexDirection: "column" }, [
          h("div", { fontFamily: "Mono", fontSize: 18, letterSpacing: 1.4, color: C.onInk }, card.label.toUpperCase()),
          h("div", { fontFamily: "Serif", fontSize: size, lineHeight: 1.05, letterSpacing: -1.2, marginTop: 20 }, card.headline),
        ]),
        h("div", { flexDirection: "column" }, [
          card.quiet ? h("div", { fontSize: 24, color: C.onInk }, clip(card.quiet)) : null,
          card.loud ? h("div", { fontSize: 24, fontWeight: 600, marginTop: 4 }, clip(card.loud)) : null,
          h("div", { justifyContent: "space-between", alignItems: "flex-end", marginTop: 22 }, [
            h("div", { fontFamily: "Mono", fontSize: 64, letterSpacing: -2.2, lineHeight: 1, color: card.netTone === "muted" ? "#fff" : C[card.netTone], whiteSpace: "nowrap" }, card.net),
            img(wordmark({ ink: "#fff", slop: C.slopOnInk }), 230, 41),
          ]),
        ]),
      ]),
      h("div", { width: 500, height: 630, background: C.wash, padding: "70px 0 70px 36px", boxSizing: "border-box" }, [
        { type: "img", props: { src: cover, width: 464, height: 490, style: { objectFit: "cover", border: `1px solid ${C.ink}` } } },
      ]),
    ]),
  );
}
