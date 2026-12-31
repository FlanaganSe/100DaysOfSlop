// Reads published days from the content folder for the small scripts. The site itself uses src/lib/data.ts.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { CONTENT_DIR } from "../src/lib/site.ts";

export type Day = { id: string; day: number; draft: boolean; publishedAt?: string; field: (name: string) => string | undefined };

export function readDays(): Day[] {
  if (!existsSync(CONTENT_DIR)) return [];
  return readdirSync(CONTENT_DIR)
    .filter((f) => /^\d{3}-/.test(f) && existsSync(`${CONTENT_DIR}/${f}/index.md`))
    .sort()
    .map((id) => {
      const front = /^---\n([\s\S]*?)\n---\n/.exec(readFileSync(`${CONTENT_DIR}/${id}/index.md`, "utf8"))?.[1] ?? "";
      const field = (name: string) => {
        const raw = new RegExp(`^${name}:[ \\t]*(.+)$`, "m").exec(front)?.[1]?.trim();
        if (!raw || raw === "null") return undefined;
        return raw.startsWith('"') ? (JSON.parse(raw) as string) : raw.replace(/^'(.*)'$/, "$1");
      };
      return { id, day: Number(id.slice(0, 3)), draft: field("draft") === "true", publishedAt: field("publishedAt"), field };
    });
}
