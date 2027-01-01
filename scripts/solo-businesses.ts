// Rebuilds src/data/solo-businesses.json from the Census Bureau's Nonemployer Statistics (public domain).
//   node scripts/solo-businesses.ts nonemp24us.txt nes_naics22.txt
// Files: https://www.census.gov/data/datasets/2024/econ/nonemployer-statistics/2024-ns.html
// Keeps kinds with 5,000 or more businesses, at the most detailed level published. Shares are of businesses, not people.
import { readFileSync, writeFileSync } from "node:fs";
const [dataFile, namesFile] = process.argv.slice(2);
if (!dataFile || !namesFile) throw new Error("Give it the data file and the names file");
// Plainer names, only where they still mean what the Census category means.
const PLAIN: Record<string, string> = {
  "4853": "Taxi, rideshare and limo drivers", "492": "Couriers and delivery", "56172": "House cleaning and janitors", "71151": "Independent artists, writers and performers",
  "812112": "Beauty salons and stylists", "53121": "Real estate agents and brokers", "48412": "Long-distance trucking", "48411": "Local trucking", "56173": "Landscaping and lawn care",
  "62441": "Child care", "7223": "Caterers and food trucks", "54151": "Programmers and IT", "52421": "Insurance agents and brokers", "53131": "Property managers", "5411": "Lawyers and legal services",
  "54192": "Photographers", "23822": "Plumbers, heating and AC", "45951": "Used-goods resellers", "23821": "Electricians", "81291": "Pet care, like dog walking and grooming", "812111": "Barbers",
  "45942": "Gift and souvenir shops", "44112": "Used car dealers", "541213": "Tax preparers", "516": "Broadcasters and online content providers", "513": "Book, software and other publishers",
  "45912": "Hobby, toy and game sellers", "3118": "Bakers", "541211": "Accountants (CPAs)", "45931": "Florists", "54194": "Vets", "445132": "Vending machine operators", "56171": "Pest control",
  "81231": "Coin-operated laundromats", "81131": "Machinery repair (not cars or electronics)", "5414": "Graphic, interior and other designers", "5416": "Management and technical consultants", "611": "Teaching, tutoring and training",
};
// Everyday words people type, under the Census category that covers them. Leave out any that are a guess.
const ALSO: Record<string, string> = {
  "812112": "hair salon hairdresser hairstylist", "812113": "manicurist", "3118": "bakery baking cakes", "81291": "dog walker pet sitter groomer boarding", "48411": "trucker truck driver", "48412": "trucker truck driver",
  "2361": "handyman home builder remodeler house contractor", "81119": "car wash detailing oil change", "81111": "mechanic car repair", "81112": "body shop car repair", "722515": "coffee shop cafe ice cream juice",
  "7211": "hotel motel bed and breakfast airbnb", "5311": "landlord rental property airbnb", "4853": "uber lyft", "492": "doordash food delivery courier", "4842": "moving company movers", "488": "towing tow truck",
  "2381": "roofing roofer mason concrete framing", "2383": "painter painting flooring tile drywall carpenter", "56172": "maid cleaner window cleaning", "56179": "pressure washing pool cleaning gutter", "562": "junk removal trash septic",
  "5616": "locksmith security guard", "541219": "bookkeeper bookkeeping", "62133": "therapist counselor", "621399": "massage therapist", "81219": "massage tattoo", "54151": "software developer web design app coder", "513": "saas app software",
  "516": "youtube youtuber podcast", "71151": "youtube writer author musician comedian actor", "7111": "band musician theater dance", "5121": "video editor film movie", "54192": "wedding videographer headshots", "5418": "marketing agency",
  "3231": "screen printing t-shirt", "3399": "jewelry maker candles signs", "3256": "soap maker cosmetics", "45951": "thrift store vintage antiques reseller ebay", "7139": "gym golf bowling", "81299": "wedding planner", "72241": "bar pub nightclub",
  "722511": "restaurant", "722513": "fast food restaurant takeout", "611": "tutor teacher coach yoga", "62441": "daycare babysitter nanny", "81231": "laundry", "81232": "laundry", "23822": "plumber hvac", "56173": "landscaper lawn mowing", "445132": "vending machines", "54194": "veterinarian",
};
const rows = (f: string) => readFileSync(f, "latin1").split(/\r?\n/).filter(Boolean).map((l) => (l.match(/("([^"]|"")*"|[^,]*)(,|$)/g) ?? []).map((x) => x.replace(/,$/, "").replace(/^"|"$/g, "")));
const all = new Map<string, Map<string, { n: number; receipts: number; flag: string }>>();
for (const [st, code, form, size, flag, n, , , receipts] of rows(dataFile)) {
  if (st === "ST" || form !== "-") continue;
  if (!all.has(code!)) all.set(code!, new Map());
  all.get(code!)!.set(size!, { n: Number(n), receipts: Number(receipts), flag: flag ?? "" });
}
const names = new Map(readFileSync(namesFile, "latin1").split(/\r?\n/).map((l) => l.match(/^(\S+)\s+(.+)$/)).filter((m) => m !== null).map((m) => [m[1]!, m[2]!.trim()]));
const UNDER_10K = ["111", "118"], OVER_100K = ["123", "125", "131", "133", "141", "1411"];
const one = (code: string) => {
  const d = all.get(code)!, total = d.get("001")!;
  const share = (sizes: string[]) => Math.round((1000 * sizes.reduce((s, k) => s + (d.get(k)?.n ?? 0), 0)) / total.n) / 10;
  return { n: total.n, under10k: share(UNDER_10K), over100k: share(OVER_100K), average: Math.round((total.receipts * 1000) / total.n) };
};
const codes = [...all.keys()].filter((c) => /^\d+$/.test(c) && c !== "00");
const kinds = codes.filter((c) => !codes.some((x) => x !== c && x.startsWith(c)) && all.get(c)!.get("001")!.n >= 5000 && [...all.get(c)!.values()].every((v) => !v.flag))
  .map((code) => { const name = PLAIN[code] ?? names.get(code); if (!name) throw new Error(`No name for ${code}`); return { code, name, ...(ALSO[code] ? { also: ALSO[code] } : {}), game: code in PLAIN, ...one(code) }; })
  .sort((a, b) => b.over100k - a.over100k || b.n - a.n);
writeFileSync("src/data/solo-businesses.json", `${JSON.stringify({ year: 2024, all: one("00"), kinds }, null, 1)}\n`);
console.log(kinds.length, "kinds", one("00"));
