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

const C = { ink: "#161d2b", paper: "#fcfcfa", blue: "#243fa9", wash: "#e5ebff", muted: "#546174", profit: "#18583f", loss: "#8d3f2a" };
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
        h("div", { flexDirection: "column", width: 310, marginTop: 30 }, [
          h("div", { ...label, color: C.blue }, (progress ?? host).toUpperCase()),
          h("div", { borderTop: `2px solid ${C.blue}`, marginTop: 170, paddingTop: 22, fontSize: 40, fontWeight: 600, lineHeight: 1.1, letterSpacing: -1 }, "One new business a day for 100 days."),
        ]),
      ]),
      h("div", { borderTop: `2px solid ${C.ink}`, paddingTop: 16, fontSize: 30, justifyContent: "space-between" }, [h("div", {}, "Most of them will probably lose money."), progress ? h("div", { ...label, color: C.muted, alignSelf: "center" }, host.toUpperCase()) : null]),
    ]),
  );
}

export type DayCard = { day: number; type: string; title: string; summary: string; net: string; netTone: "profit" | "loss" | "muted"; made: string; spent: string; coverPath?: string };

/** The card for one day: the project leads, the masthead is small. */
export async function renderDayCard(card: DayCard) {
  const cover = card.coverPath
    ? "data:image/jpeg;base64," + (await sharp(card.coverPath).resize(520, 630, { fit: "cover" }).jpeg({ quality: 82 }).toBuffer()).toString("base64")
    : undefined;
  const width = cover ? 680 : 1200;
  const long = card.title.length > (cover ? 16 : 26);
  const titleSize = cover ? (long ? 64 : 80) : long ? 84 : 104;
  const summary = card.summary.length > 120 ? card.summary.slice(0, card.summary.lastIndexOf(" ", 117)) + "…" : card.summary;
  return toJpeg(
    h("div", { width: 1200, height: 630, background: C.paper, color: C.ink, fontFamily: "Sans" }, [
      h("div", { width, height: 630, flexDirection: "column", justifyContent: "space-between", padding: "36px 48px 40px", boxSizing: "border-box" }, [
        h("div", { flexDirection: "column" }, [
          h("div", { justifyContent: "space-between", alignItems: "center", borderBottom: `2px solid ${C.ink}`, paddingBottom: 18 }, [
            img(wordmark({ ink: C.ink, slop: C.blue }), 258, 46),
            h("div", { ...label, color: C.blue }, `DAY ${String(card.day).padStart(2, "0")} / ${SITE.totalDays}`),
          ]),
          h("div", { ...label, color: C.blue, marginTop: 30 }, card.type.toUpperCase()),
          h("div", { fontFamily: "Serif", fontSize: titleSize, lineHeight: 1, letterSpacing: -2, marginTop: 12 }, card.title),
          h("div", { fontSize: cover ? 26 : 30, lineHeight: 1.3, marginTop: 20, maxWidth: 860 }, summary),
        ]),
        // Beside a photo the column is narrow, so the made/spent line goes under the net instead of next to it.
        h("div", { flexDirection: cover ? "column" : "row", alignItems: cover ? "flex-start" : "flex-end", justifyContent: "space-between", background: C.wash, padding: "18px 24px" }, [
          h("div", { alignItems: "baseline" }, [
            h("div", { fontSize: cover ? 60 : 68, fontWeight: 600, letterSpacing: -3, lineHeight: 1, color: C[card.netTone], whiteSpace: "nowrap" }, card.net),
            h("div", { ...label, color: C.blue, marginLeft: 14 }, "NET"),
          ]),
          h("div", { ...label, fontSize: 18, paddingBottom: cover ? 0 : 6, marginTop: cover ? 10 : 0, whiteSpace: "nowrap" }, `${card.made} MADE  /  ${card.spent} SPENT`),
        ]),
      ]),
      cover ? { type: "img", props: { src: cover, width: 520, height: 630, style: { objectFit: "cover" } } } : null,
    ]),
  );
}
