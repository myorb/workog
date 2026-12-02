// Scrape every Weiterbildungsbefugnis from the BLÄK WBB search portal
// (https://wbbsuche.app.blaek.de/WBBSuchePortal/SucheEinfach) and write
// the training sites, with private practices flagged, to data/wbb/.
//
// Usage: bun scripts/wbb-practices.ts

import { mkdir, writeFile } from "node:fs/promises";

const BASE = "https://wbbsuche.app.blaek.de/WBBSuchePortal/SucheEinfach";
const PAGE_SIZE = 100;
const OUT_DIR = "data/wbb";

type Befugnis = {
  id: string; // e.g. B38866
  site: string[]; // address lines of the Weiterbildungsstätte
  name: string; // site lines minus postcode/city and street
  postcode: string;
  city: string;
  street: string;
  specialty: string; // e.g. "FA Kinder- und Jugendmedizin, Facharzt"
  months: number | null;
  trainer: string;
};

const cookies = new Map<string, string>();
const cookieHeader = () => [...cookies].map(([k, v]) => `${k}=${v}`).join("; ");
function keepCookies(res: Response) {
  for (const c of res.headers.getSetCookie()) {
    const [kv] = c.split(";");
    const i = kv.indexOf("=");
    cookies.set(kv.slice(0, i), kv.slice(i + 1));
  }
}

const decode = (s: string) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");

const lines = (html: string) =>
  html
    .split(/<br\s*\/?>/i)
    .map((l) => decode(l.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim())
    .filter(Boolean);

function parseRows(html: string): Befugnis[] {
  const out: Befugnis[] = [];
  const rowRe = /<tr style="background-color: rgba[^>]*>([\s\S]*?)<\/tr>/g;
  for (const [, row] of html.matchAll(rowRe)) {
    const tds = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1]);
    const id = row.match(/befugnisNummer=(B\d+)/)?.[1];
    if (!id || tds.length < 2) continue;

    const site = lines(tds[0]);
    const pcIdx = site.findIndex((l) => /^\d{5}\s/.test(l));
    const [postcode, ...cityParts] = pcIdx >= 0 ? site[pcIdx].split(" ") : [""];
    const name = (pcIdx >= 0 ? site.slice(0, pcIdx) : site).join(", ");
    const street = pcIdx >= 0 ? site.slice(pcIdx + 1).join(", ") : "";

    const info = lines(tds[1]);
    const idIdx = info.findIndex((l) => l.startsWith(id));
    const months = Number(info[idIdx]?.match(/,\s*(\d+)\s*Monate/)?.[1]) || null;
    const trainer = info
      .slice(idIdx + 1)
      .filter((l) => !/Nebenbestimmung/.test(l))
      .join("; ");

    out.push({
      id,
      site,
      name,
      postcode,
      city: cityParts.join(" "),
      street,
      specialty: info[0] ?? "",
      months,
      trainer,
    });
  }
  return out;
}

async function get(): Promise<string> {
  const res = await fetch(`${BASE}?search=true&back=true`, { headers: { cookie: cookieHeader() } });
  keepCookies(res);
  return res.text();
}

async function page(token: string, index: number): Promise<string> {
  const body = new URLSearchParams({
    SuchArt: "einfach",
    Befugnis: "",
    Baustein: "",
    Arzt: "",
    wohnort: "",
    Entfernung: "50",
    search: "true",
    Anzahl: String(PAGE_SIZE),
    __RequestVerificationToken: token,
    paginationIndex: String(index),
  });
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(BASE, {
        method: "POST",
        headers: { cookie: cookieHeader(), "content-type": "application/x-www-form-urlencoded" },
        body,
      });
      keepCookies(res);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (e) {
      if (attempt >= 4) throw e;
      await Bun.sleep(1000 * attempt);
    }
  }
}

// Private practice = no hospital/clinic marker, and a practice marker or a
// person's name (Dr./Praxis/MVZ/Gemeinschaftspraxis/…) as the site name.
const CLINIC = /klinik|klinikum|krankenhaus|spital|universit|hospital|bezirkskrankenhaus|kliniken|\bBKH\b|fachklinik|rehabilit|reha\b|zentrum für psychiatrie|institut|landesamt|gesundheitsamt|bundeswehr|sanitätsdienst|labor\b/i;
const PRACTICE = /praxis|\bMVZ\b|medizinisches versorgungszentrum|\bBAG\b|berufsausübungsgemeinschaft|praxisgemeinschaft|\bDr\.|\bmed\.|facharzt|fachärzt|allgemeinmedizin|hausarzt|hausärzt|ärzte\b|arzt\b/i;
const kind = (b: Befugnis): "practice" | "mvz" | "clinic" | "other" => {
  if (/\bMVZ\b|medizinisches versorgungszentrum/i.test(b.name)) return "mvz";
  if (CLINIC.test(b.name)) return "clinic";
  if (PRACTICE.test(b.name)) return "practice";
  return "other";
};

const first = await get();
const token = first.match(/name="__RequestVerificationToken" type="hidden" value="([^"]+)"/)?.[1];
if (!token) throw new Error("no verification token");

const p1 = await page(token, 1);
const total = Number(p1.match(/von (\d+) gefundenen/)?.[1]);
const pages = Math.ceil(total / PAGE_SIZE);
console.log(`${total} Befugnisse, ${pages} pages`);

const all: Befugnis[] = parseRows(p1);
for (let i = 2; i <= pages; i++) {
  const rows = parseRows(await page(token, i));
  all.push(...rows);
  if (i % 10 === 0 || i === pages) console.log(`page ${i}/${pages}: ${all.length} rows`);
  await Bun.sleep(200);
}

const byId = new Map(all.map((b) => [b.id, b]));
console.log(`${byId.size} unique Befugnisse (expected ${total})`);

// Group Befugnisse by site (name + postcode + street).
type Site = {
  name: string;
  kind: ReturnType<typeof kind>;
  postcode: string;
  city: string;
  street: string;
  specialties: string[];
  trainers: string[];
  befugnisse: string[];
};
const sites = new Map<string, Site>();
for (const b of byId.values()) {
  const key = `${b.name}|${b.postcode}|${b.street}`.toLowerCase();
  let s = sites.get(key);
  if (!s) {
    s = { name: b.name, kind: kind(b), postcode: b.postcode, city: b.city, street: b.street, specialties: [], trainers: [], befugnisse: [] };
    sites.set(key, s);
  }
  if (!s.specialties.includes(b.specialty)) s.specialties.push(b.specialty);
  if (b.trainer && !s.trainers.includes(b.trainer)) s.trainers.push(b.trainer);
  s.befugnisse.push(b.id);
}

const sorted = [...sites.values()].sort((a, b) => a.name.localeCompare(b.name, "de"));
const practices = sorted.filter((s) => s.kind === "practice" || s.kind === "mvz");
const counts = Object.groupBy(sorted, (s) => s.kind);
console.log(Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, v!.length])));

await mkdir(OUT_DIR, { recursive: true });
await writeFile(`${OUT_DIR}/befugnisse.json`, JSON.stringify([...byId.values()], null, 1));
await writeFile(`${OUT_DIR}/sites.json`, JSON.stringify(sorted, null, 1));
await writeFile(`${OUT_DIR}/practices.json`, JSON.stringify(practices, null, 1));
console.log(`wrote ${OUT_DIR}/{befugnisse,sites,practices}.json — ${practices.length} practices/MVZ`);
