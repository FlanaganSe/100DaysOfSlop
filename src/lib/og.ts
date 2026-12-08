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

const C = {
  ink: "#111318",
  paper: "#faf8f3",
  card: "#ffffff",
  rule: "#dfddd4",
  blue: "#203da6",
  muted: "#565d67",
  profit: "#0d6842",
  loss: "#b5341f",
  profitTint: "#dff1e7",
  lossTint: "#fbe6e0",
  surface: "#f0eee6",
  mark: "#ffe14d",
};
const marks = { ink: C.ink, slop: C.blue };
const host = new URL(SITE.url).host;

async function toJpeg(tree: Node): Promise<Uint8Array<ArrayBuffer>> {
  const svg = await satori(tree as never, { width: 1200, height: 630, fonts: await fonts });
  // JPEG, not PNG: a card with a photo is about 370 KB as PNG, and WhatsApp drops previews over 600 KB.
  const png = new Resvg(svg).render().asPng();
  return new Uint8Array(await sharp(png).jpeg({ quality: 88, mozjpeg: true }).toBuffer());
}

export type CellTone = "empty" | "next" | "profit" | "loss" | "even" | "waiting";

/** The card for the site itself: the premise, the headline with yellow mark, and a live 10x10 progress board. */
export function renderSiteCard(opts?: { progress?: string; net?: string; netTone?: "profit" | "loss" | "muted"; cells?: CellTone[] }) {
  const big = { fontSize: 80, fontWeight: 800, lineHeight: 1.03, letterSpacing: -3.2 };
  const cells: CellTone[] = opts?.cells ?? Array.from({ length: 100 }, (_, i) => (i === 0 ? "next" : "empty"));
  const cellFill: Record<CellTone, string> = {
    empty: C.card,
    next: C.mark,
    profit: C.profit,
    loss: C.loss,
    even: C.muted,
    waiting: C.ink,
  };
  const gridRows = Array.from({ length: 10 }, (_, r) =>
    h(
      "div",
      { gap: 6 },
      Array.from({ length: 10 }, (_, c) => {
        const tone = cells[r * 10 + c] ?? "empty";
        return h("div", {
          width: 26,
          height: 26,
          borderRadius: 4,
          background: cellFill[tone],
          border: tone === "empty" ? `1.5px solid ${C.rule}` : tone === "next" ? `2px solid ${C.ink}` : "none",
        });
      }),
    ),
  );

  return toJpeg(
    h("div", { width: 1200, height: 630, justifyContent: "space-between", background: C.paper, color: C.ink, fontFamily: "Sans", padding: "50px 56px 46px", boxSizing: "border-box" }, [
      h("div", { width: 720, height: "100%", flexDirection: "column", justifyContent: "space-between" }, [
        h("div", { flexDirection: "column", alignItems: "flex-start" }, [
          h("div", { fontSize: 28, fontWeight: 600, letterSpacing: -0.4, color: C.muted }, SITE.tagline),
          h("div", { ...big, marginTop: 22 }, "Most of them"),
          h("div", { ...big, marginTop: 2 }, "will probably"),
          h("div", { ...big, background: C.mark, padding: "2px 16px 10px", marginTop: 8, transform: "rotate(-1deg)", whiteSpace: "nowrap" }, "lose money."),
        ]),
        h("div", { justifyContent: "space-between", alignItems: "flex-end" }, [
          img(wordmark(marks), 300, 54),
          h("div", { fontFamily: "Mono", fontSize: 24, color: C.muted }, opts?.progress ?? host),
        ]),
      ]),
      h("div", { width: 344, flexDirection: "column", justifyContent: "space-between", alignItems: "flex-end" }, [
        h("div", { flexDirection: "column", gap: 6, padding: 14, borderRadius: 8, background: C.card, border: `1.5px solid ${C.rule}` }, gridRows),
        opts?.net
          ? h("div", { flexDirection: "column", alignItems: "flex-end" }, [
              h("div", { fontFamily: "Mono", fontSize: 44, fontWeight: 500, letterSpacing: -2, color: opts.netTone === "muted" ? C.ink : C[opts.netTone ?? "ink"] }, opts.net),
              h("div", { fontSize: 18, color: C.muted }, "after costs so far"),
            ])
          : h("div", { fontFamily: "Mono", fontSize: 22, color: C.muted }, host),
      ]),
    ]),
  );
}

/** Tailored card for secondary pages (/about/, /pitch/). */
export function renderPageCard(eyebrow: string, line1: string, highlight: string, footerNote: string) {
  const big = { fontSize: 88, fontWeight: 800, lineHeight: 1.04, letterSpacing: -3.5 };
  return toJpeg(
    h("div", { width: 1200, height: 630, flexDirection: "column", justifyContent: "space-between", background: C.paper, color: C.ink, fontFamily: "Sans", padding: "54px 60px 48px", boxSizing: "border-box" }, [
      h("div", { flexDirection: "column", alignItems: "flex-start" }, [
        h("div", { fontSize: 30, fontWeight: 600, color: C.muted }, eyebrow),
        h("div", { ...big, marginTop: 28 }, line1),
        h("div", { ...big, background: C.mark, padding: "2px 18px 10px", marginTop: 12, transform: "rotate(-1deg)" }, highlight),
      ]),
      h("div", { justifyContent: "space-between", alignItems: "flex-end" }, [
        img(wordmark(marks), 310, 56),
        h("div", { fontFamily: "Mono", fontSize: 24, color: C.muted }, footerNote),
      ]),
    ]),
  );
}

export type DayCard = {
  /** The small line at the top: "Day 12 of 100". */
  label: string;
  headline: string;
  /** Two lines above the money: the first is quiet, the second is the point. */
  quiet?: string;
  loud?: string;
  net: string;
  netTone: "profit" | "loss" | "muted";
  coverPath: string;
};

/** The card for one day or one update: the sentence and the number on warm paper, the picture filling the other side. */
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
          h("div", { fontSize: 24, fontWeight: 600, color: C.muted }, card.label),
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
