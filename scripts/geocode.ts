/**
 * Adds coordinates for new medical job places to data/geo/places.json, which
 * the "near a town" search (/medicine/near) measures distances with. Places
 * come from the job labels ("München, Bayern, Germany"); their coordinates
 * from GeoNames (https://www.geonames.org, CC BY 4.0), every town of 500+
 * people, and for the regions some sources give instead of a town ("Twente",
 * "Haute-Garonne", the NUTS code "es511"), Eurostat's NUTS label points
 * (© EuroGeographics for the administrative boundaries).
 *
 * Runs after each daily fetch. It only downloads GeoNames and NUTS (about
 * 16 MB, cached for a month) when there is a place it hasn't looked up yet; places with no
 * match are kept as null and not looked up again unless run with --retry.
 *
 *   bun scripts/geocode.ts [--retry]
 */
import { existsSync } from "node:fs";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { getOpenMedicineJobs } from "../src/lib/jobs.ts";
import { GERMANY, medicinePlaceOf } from "../src/lib/medicine.ts";
import { type LatLon, PLACES_FILE, type PlaceTable, placeKey } from "../src/lib/geo.ts";

const GEONAMES = "https://download.geonames.org/export/dump";
/** Same NUTS version as scripts/nuts-names.ts, whose codes EURES labels use */
const NUTS = "https://gisco-services.ec.europa.eu/distribution/v2/nuts/geojson/NUTS_LB_2021_4326.geojson";
const CACHE = join(tmpdir(), "workog-geonames");
const MAX_AGE_MS = 30 * 24 * 3600 * 1000;

/** ISO codes of the medicine countries, by slug */
const COUNTRY_CODES: Record<string, string> = {
  austria: "AT", belgium: "BE", bulgaria: "BG", croatia: "HR", cyprus: "CY", czechia: "CZ", denmark: "DK", estonia: "EE",
  finland: "FI", france: "FR", germany: "DE", greece: "GR", hungary: "HU", iceland: "IS", ireland: "IE", italy: "IT",
  latvia: "LV", liechtenstein: "LI", lithuania: "LT", luxembourg: "LU", malta: "MT", netherlands: "NL", norway: "NO",
  poland: "PL", portugal: "PT", romania: "RO", slovakia: "SK", slovenia: "SI", spain: "ES", sweden: "SE",
  switzerland: "CH", "united-kingdom": "GB",
};

/** GeoNames' admin1 code of each German state, by slug */
const STATE_CODES: Record<string, string> = {
  "baden-wuerttemberg": "01", bavaria: "02", bremen: "03", hamburg: "04", hesse: "05", "lower-saxony": "06",
  "north-rhine-westphalia": "07", "rhineland-palatinate": "08", saarland: "09", "schleswig-holstein": "10",
  brandenburg: "11", "mecklenburg-vorpommern": "12", saxony: "13", "saxony-anhalt": "14", thuringia: "15", berlin: "16",
};

/** Lowercase, without accents, ß as ss and hyphens as spaces: "Bad Säckingen" and "bad-sackingen" match. */
export const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/ß/g, "ss")
    .replace(/[-‐–'’.]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

interface Town {
  lat: number;
  lon: number;
  population: number;
  /** "DE.02", "FR.93.13": country with admin1, and with admin2 */
  admin1: string;
  admin2: string;
}

export interface Gazetteer {
  /** "DE|munchen" → towns with that name or alternate name */
  towns: Map<string, Town[]>;
  /** "FR|bouches du rhone" → admin codes of regions with that name */
  regions: Map<string, string[]>;
  /** the largest town of each admin1 and admin2 code */
  largest: Map<string, Town>;
  /** "AT|waldviertel" and "ES|es511" → the NUTS region's label point */
  nuts: Map<string, LatLon>;
}

/** NUTS writes these two countries' codes its own way */
const NUTS_COUNTRY: Record<string, string> = { EL: "GR", UK: "GB" };

const round = (n: number) => Math.round(n * 1000) / 1000;
const coords = (t: Town): LatLon => [round(t.lat), round(t.lon)];

const push = <K, V>(map: Map<K, V[]>, key: K, value: V) => {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
};

/** Words regions are named with that labels leave out ("Département des Yvelines" → "Yvelines") */
const REGION_WORDS = /^(departement( de la| des| du| de| d)?|county( of)?|province( of)?|provincia( di)?|region( of)?|landkreis|kreis|canton( of)?|kanton) | (county|province|lan|region|kraj|kommun|kommune|fylke|maakunta)$/;

/** Builds the lookup from GeoNames' cities500.txt, admin1CodesASCII.txt and admin2Codes.txt, and NUTS label points (GeoJSON). */
export function buildGazetteer(cities: string, admin1: string, admin2: string, nuts: string): Gazetteer {
  const g: Gazetteer = { towns: new Map(), regions: new Map(), largest: new Map(), nuts: new Map() };
  const wanted = new Set(Object.values(COUNTRY_CODES));
  for (const line of cities.split("\n")) {
    const f = line.split("\t");
    const country = f[8];
    if (!country || !wanted.has(country)) continue;
    const town: Town = {
      lat: Number(f[4]),
      lon: Number(f[5]),
      population: Number(f[14]) || 0,
      admin1: `${country}.${f[10]}`,
      admin2: `${country}.${f[10]}.${f[11]}`,
    };
    const names = new Set([f[1]!, f[2]!, ...(f[3] ? f[3].split(",") : [])].map(fold).filter(Boolean));
    for (const name of names) push(g.towns, `${country}|${name}`, town);
    for (const code of [town.admin1, town.admin2]) {
      if ((g.largest.get(code)?.population ?? -1) < town.population) g.largest.set(code, town);
    }
  }
  for (const line of [...admin1.split("\n"), ...admin2.split("\n")]) {
    const [code, name, ascii] = line.split("\t");
    if (!code || !name || !wanted.has(code.slice(0, 2))) continue;
    for (const n of new Set([fold(name), fold(ascii ?? ""), fold(name).replace(REGION_WORDS, "")])) {
      if (n) push(g.regions, `${code.slice(0, 2)}|${n}`, code);
    }
  }
  const features = (JSON.parse(nuts) as { features: { properties: { NUTS_ID: string; CNTR_CODE: string; NAME_LATN: string; NUTS_NAME: string; LAT: number; LON: number } }[] }).features;
  // larger regions first, so a name shared by a region and its subregion gets the larger one
  for (const { properties: p } of features.sort((a, b) => a.properties.NUTS_ID.length - b.properties.NUTS_ID.length)) {
    const country = NUTS_COUNTRY[p.CNTR_CODE] ?? p.CNTR_CODE;
    if (!wanted.has(country)) continue;
    const point: LatLon = [round(p.LAT), round(p.LON)];
    for (const n of [p.NUTS_ID, p.NAME_LATN, p.NUTS_NAME].map(fold)) {
      if (!g.nuts.has(`${country}|${n}`)) g.nuts.set(`${country}|${n}`, point);
    }
  }
  return g;
}

/** German labels' abbreviations, written out the way GeoNames names the town ("Mühldorf a.Inn" → "Mühldorf am Inn") */
const ABBREVIATIONS: [RegExp, string][] = [
  [/\s+a\.\s?d\.\s?/i, " an der "],
  [/\s+i\.\s?d\.\s?/i, " in der "],
  [/\s+o\.\s?d\.\s?/i, " ob der "],
  [/\s+a\.\s?/i, " am "],
  [/\s+i\.\s?/i, " im "],
  [/\s+b\.\s?/i, " bei "],
];

/**
 * Ways a label may write a town GeoNames has under a shorter name, tried in
 * order: as is, "Halle (Saale)" → "Halle", "Rothenburg ob der Tauber" →
 * "Rothenburg", "St. Ingbert" ↔ "Sankt Ingbert", "Berlin-Mitte" → "Berlin".
 */
export function nameVariants(name: string): string[] {
  const out = [name];
  const add = (v: string) => {
    v = v.trim();
    if (v && !out.includes(v)) out.push(v);
  };
  add(ABBREVIATIONS.reduce((v, [re, full]) => v.replace(re, full), name));
  add(name.replace(/\s*\(.*?\)\s*/g, " "));
  add(name.replace(/^(landkreis|kreis|stadt|region|raumordnungsregion|ostseebad|nordseebad)\s+/i, ""));
  add(name.replace(/\s+[A-Z][A-Za-z]?\.?$/, ""));
  add(name.replace(/^St\.?\s/i, "Sankt ").replace(/\sSt\.?\s/i, " Sankt "));
  add(name.replace(/^Sankt\s/i, "St. "));
  for (const v of [...out]) add(v.replace(/\s+(an der|an den|am|im|in der|in|bei|ob der|vor der|auf der|a\. ?d\.|i\. ?d\.|upon|on|on the|sur|en|lès|les|am Main)\s.*$/i, ""));
  for (const v of [...out]) add(v.split(/\s*[/,]\s*|\s+-\s+/)[0]!);
  for (const v of [...out]) add(v.split("-")[0]!);
  return out;
}

/**
 * Coordinates for a town named in a job label, in `country` (ISO code) and,
 * in Germany, in the GeoNames admin1 code `state`. Of several towns with the
 * name, the largest; a region name gets its largest town.
 */
export function locate(g: Gazetteer, country: string, name: string, state?: string): LatLon | undefined {
  const inState = (t: Town) => !state || t.admin1 === `${country}.${state}`;
  const variants = nameVariants(name).map(fold);
  for (const variant of variants) {
    const towns = (g.towns.get(`${country}|${variant}`) ?? []).filter(inState);
    if (towns.length) return coords(towns.reduce((a, b) => (b.population > a.population ? b : a)));
  }
  // German labels always name a town, and German NUTS regions would ignore the state
  if (state) return undefined;
  for (const variant of variants) {
    for (const n of new Set([variant, variant.replace(REGION_WORDS, "")])) {
      const point = g.nuts.get(`${country}|${n}`);
      if (point) return point;
      for (const code of g.regions.get(`${country}|${n}`) ?? []) {
        const town = g.largest.get(code);
        if (town) return coords(town);
      }
    }
  }
  return undefined;
}

/** A data file, downloaded once a month into the temp folder. */
async function cachedFile(url: string): Promise<string> {
  const path = join(CACHE, url.split("/").at(-1)!);
  const fresh = existsSync(path) && Date.now() - (await stat(path)).mtimeMs < MAX_AGE_MS;
  if (!fresh) {
    await mkdir(CACHE, { recursive: true });
    const res = await fetch(url, { signal: AbortSignal.timeout(120_000) });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    await writeFile(path, new Uint8Array(await res.arrayBuffer()));
  }
  return path;
}

async function loadGazetteer(): Promise<Gazetteer> {
  const zip = await cachedFile(`${GEONAMES}/cities500.zip`);
  const unzip = Bun.spawn(["unzip", "-p", zip, "cities500.txt"], { stdout: "pipe" });
  const cities = await new Response(unzip.stdout).text();
  if ((await unzip.exited) !== 0) throw new Error(`unzip failed for ${zip}`);
  const [admin1, admin2, nuts] = await Promise.all(
    [`${GEONAMES}/admin1CodesASCII.txt`, `${GEONAMES}/admin2Codes.txt`, NUTS].map(async (url) => readFile(await cachedFile(url), "utf8")),
  );
  return buildGazetteer(cities, admin1, admin2, nuts);
}

/** One entry per line, sorted, so the daily diff shows only the new places. */
export const formatTable = (table: PlaceTable) =>
  `{\n${Object.keys(table)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${JSON.stringify(table[k])}`)
    .join(",\n")}\n}\n`;

async function main() {
  const retry = process.argv.includes("--retry");
  const table: PlaceTable = existsSync(PLACES_FILE) ? JSON.parse(await readFile(PLACES_FILE, "utf8")) : {};
  const todo = new Map<string, { country: string; state?: string; name: string }>();
  for (const job of await getOpenMedicineJobs()) {
    const place = medicinePlaceOf(job);
    const key = placeKey(place);
    if (!key || !place.country || !place.city) continue;
    if (key in table && (table[key] !== null || !retry)) continue;
    const country = COUNTRY_CODES[place.country];
    if (!country) continue;
    todo.set(key, { country, state: place.country === GERMANY ? STATE_CODES[place.state!] : undefined, name: place.city.name });
  }
  if (!todo.size) {
    console.log("geocode: no new places");
    return;
  }
  const g = await loadGazetteer();
  const missed: string[] = [];
  for (const [key, p] of todo) {
    const found = locate(g, p.country, p.name, p.state) ?? null;
    table[key] = found;
    if (!found) missed.push(key);
  }
  await mkdir(dirname(PLACES_FILE), { recursive: true });
  await writeFile(PLACES_FILE, formatTable(table));
  console.log(`geocode: ${todo.size - missed.length} of ${todo.size} new places found${missed.length ? `; no match for ${missed.join("; ")}` : ""}`);
}

if (import.meta.main) await main();
