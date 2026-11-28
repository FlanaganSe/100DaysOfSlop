import paths from "../assets/wordmark-paths.json";

// The slipped masthead: the lower half of "Slop" prints 3 units out of register.
// Outlines come from the identity export, so no font is needed to draw it.
type Colors = { ink: string; slop: string };

const slop = (c: Colors, id: string) =>
  `<clipPath id="${id}a"><rect width="193" height="70"/></clipPath><clipPath id="${id}b"><rect width="193" height="72"/></clipPath>` +
  `<g clip-path="url(#${id}a)"><path transform="translate(2)" d="${paths.slop}" fill="${c.slop}"/></g>` +
  `<g transform="translate(0 70.9)" clip-path="url(#${id}b)"><path transform="translate(5 -70)" d="${paths.slop}" fill="${c.slop}"/></g>`;

const svg = (viewBox: string, w: number, h: number, attrs: string, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${w}" height="${h}" ${attrs}>${body}</svg>`;
const text = (c: Colors) => `<path transform="translate(6 -24)" d="${paths.text}" fill="${c.ink}"/>`;

/** "100 Days of Slop" on one line, 622 x 111. */
export const wordmark = (c: Colors, attrs = "", id = "wm") => svg("0 0 622 111", 622, 111, attrs, `${text(c)}<g transform="translate(443 -24)">${slop(c, id)}</g>`);
/** "100 Days of" alone, 432 x 111. */
export const daysOfMark = (c: Colors) => svg("0 0 432 111", 432, 111, "", text(c));
/** "Slop" alone, 196 x 120, for the share image where it runs large. */
export const slopMark = (c: Colors, id = "sm") => svg("0 22 196 120", 196, 120, "", slop(c, id));
