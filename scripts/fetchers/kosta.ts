import type { Job } from "../../src/lib/schema.ts";
import { germanLocation, levelOf, MEDICINE, specialtyOf, stateForName, stateForPostalCode } from "../../src/lib/medicine.ts";
import { sanitizeDescription } from "../../src/lib/normalize.ts";
import { getText, mapLimit } from "./http.ts";
import type { Fetcher } from "./types.ts";

const BASE = "https://www.kosta-bayern.de/stellenportal/startseite/stellenboerse-allgemeinmedizin/stellenangebote";
const detailUrl = (id: string) => `${BASE}/stellenangebot-details?ID=${id}`;

/** An offer as the list page shows it. */
export interface Listing {
  /** a GUID like "DEAD8925-5056-8634-5B3211C8B7DD4B01" */
  id: string;
  /** "Einzelpraxis", "Gemeinschaftspraxis", "MVZ Einrichtung", "Krankenhaus", … */
  institution: string;
  /** the Landkreis or city, e.g. "Dingolfing-Landau/Isar" */
  district: string;
}

/** The fields of an offer's detail page. */
export interface Detail {
  /** e.g. "Allgemeinmedizin" */
  field: string;
  institution: string;
  /** the trainer, "Dr. med. Albert Wicht" */
  trainer: string;
  /** the other doctors authorised to train at the site */
  otherTrainers: string[];
  /** "24 Monate FA Allgemeinmedizin …" */
  authorisation?: string;
  /** dd.mm.yyyy */
  received?: string;
  start?: string;
  hours?: string;
  pay?: string;
  network?: string;
  /** contact block lines between the trainer and the street, e.g. a hospital's name */
  organisation?: string;
  postcode?: string;
  city?: string;
  website?: string;
  /** the free-text panels, as HTML */
  sections: { heading: string; html: string }[];
}

type RawJob = Listing & { detail?: Detail; previous?: Job };

const ENTITIES: Record<string, string> = { auml: "ä", ouml: "ö", uuml: "ü", Auml: "Ä", Ouml: "Ö", Uuml: "Ü", szlig: "ß", nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', euro: "€" };
const decode = (s: string) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, name) => ENTITIES[name] ?? m);

/** Plain text of an HTML fragment, one entry per line (br/p break lines). */
const lines = (html: string) =>
  decode(html.replace(/<!--[\s\S]*?-->/g, "").replace(/<(br|\/p|\/li|\/tr)\b[^>]*>/gi, "\n").replace(/<[^>]+>/g, " "))
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);
const text = (html: string) => lines(html).join(" ");

/** Every offer on the list page: its id, institution type and district. */
export function parseList(html: string): Listing[] {
  const out = new Map<string, Listing>();
  const cards = html.split(/<div class="thumbnail clickable/).slice(1);
  for (const card of cards) {
    const id = card.match(/stellenangebot-details\?ID=([A-F0-9-]+)/i)?.[1];
    if (!id) continue;
    const institution = text(card.match(/<li>ab <span>[^<]*<\/span>\s*<\/li>\s*<li>([^<]*)<\/li>/)?.[1] ?? "");
    const district = text(card.match(/<span>([^<]+)<\/span>\s*<span class="glyphicon glyphicon-map-marker"/)?.[1] ?? "");
    out.set(id, { id, institution, district });
  }
  return [...out.values()];
}

/** The value cell after a `<strong>label</strong>` cell in the detail page's tables. */
function cell(html: string, label: string): string | undefined {
  const re = new RegExp(`<strong>\\s*${label}\\s*</strong>\\s*</td>\\s*<td[^>]*>([\\s\\S]*?)</td>`, "i");
  const m = html.match(re);
  return m ? m[1] : undefined;
}

/** The panel body under a panel heading. */
function panel(html: string, heading: string): string | undefined {
  const re = new RegExp(`<h3 class="panel-title[^"]*">\\s*${heading}\\s*</h3>[\\s\\S]*?<div class="panel-body">([\\s\\S]*?)</div>\\s*(?:<!--[^>]*-->\\s*)?</div>`, "i");
  return html.match(re)?.[1];
}

/** A contact line naming a practice or hospital, not a street, an address addition or another doctor. */
const isOrganisationLine = (l: string) =>
  !/\d|stra(ß|ss)e\b|str\.|weg\b|platz\b|gasse\b|allee\b|ring\b|^(im|in der|am|c\/o)\s/i.test(l) && (!/\b(dr|prof)\./i.test(l) || /praxis|mvz|klinik|zentrum/i.test(l));

export function parseDetail(raw: string): Detail {
  const html = raw.replace(/<script[\s\S]*?<\/script>/gi, "");
  const authorisationCell = cell(html, "Befugnis/WO \\(Jahr\\)");
  const authorisation = authorisationCell ? lines(authorisationCell.split(/<em>|<!--/i)[0]!).join(" ") : undefined;

  // "Kreis | Fachgebiet" and "Weiterbildungsverbund | Institution" are header rows above value rows
  const spans = [...(panel(html, "DATEN") ?? "").matchAll(/<span[^>]*class="form-control-static"[^>]*>([\s\S]*?)<\/span>/g)].map((m) => text(m[1]!));
  const [, field = "", network, institution = ""] = spans;

  const contact = lines(panel(html, "KONTAKT") ?? "").filter((l) => !/^(Herr|Frau|Divers)$/i.test(l));
  const pcIdx = contact.findIndex((l) => /^\d{5}\s/.test(l));
  const [postcode, ...cityParts] = pcIdx >= 0 ? contact[pcIdx]!.split(" ") : [];
  const trainer = text(cell(html, "Titel/Vor- u\\. Nachname") ?? "") || contact[0] || "";
  // between the trainer's name and the street: an organisation's name, when there is one
  const organisation = pcIdx > 1 ? contact.slice(1, pcIdx).filter(isOrganisationLine).join(", ") : undefined;
  const website = (panel(html, "KONTAKT") ?? "").match(/<a href="(https?:\/\/[^"]+)"/)?.[1];

  const sections = [
    ["BESCHREIBUNG DER WEITERBILDUNGSSTÄTTE/LEISTUNGSSPEKTRUM", "Weiterbildungsstätte und Leistungsspektrum"],
    ["AUFGABENBEREICH/SPEZIELLE ANFORDERUNGEN", "Aufgaben und Anforderungen"],
    ["SONSTIGE ANGEBOTE", "Sonstige Angebote"],
    ["VERKEHRSANBINDUNG/WEITERE ANGEBOTE", "Verkehrsanbindung"],
  ]
    .map(([h, heading]) => ({ heading: heading!, html: (panel(html, h!) ?? "").trim() }))
    .filter((s) => text(s.html));

  const value = (label: string) => {
    const v = cell(html, label);
    return v ? text(v.split(/<p class="text-muted"/i)[0]!) || undefined : undefined;
  };
  return {
    field,
    institution,
    trainer,
    otherTrainers: text(cell(html, "weitere Weiterbilder") ?? "").split(/\s*[,;]\s*/).filter(Boolean),
    authorisation,
    received: value("Eingegangen am"),
    start: value("Eintrittsdatum"),
    hours: value("&nbsp;?\\s*Beschäftigung in") ?? value("Beschäftigung in"),
    pay: value("Vergütung \\(Vollzeit\\)/Tarif Klinik"),
    network: network && !/kein Verbund/i.test(network) ? network : undefined,
    organisation: organisation || undefined,
    postcode,
    city: cityParts.join(" ") || undefined,
    website,
    sections,
  };
}

const isoDate = (d: string | undefined) => {
  const m = d?.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}T00:00:00.000Z` : undefined;
};

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** The detail page as a description: the facts first, then the practice's own text. Contact details stay on KoStA. */
export function detailHtml(d: Detail): string {
  const facts = [
    ["Weiterbildungsstätte", d.institution],
    ["Weiterbilder", [d.trainer, ...d.otherTrainers].filter(Boolean).join(", ")],
    ["Weiterbildungsbefugnis", d.authorisation],
    ["Weiterbildungsverbund", d.network],
    ["Beschäftigung", d.hours],
    ["Eintritt", d.start],
    ["Vergütung", d.pay],
  ].filter(([, v]) => v);
  const list = `<ul>${facts.map(([k, v]) => `<li><strong>${k}:</strong> ${escapeHtml(v!)}</li>`).join("")}</ul>`;
  const body = d.sections.map((s) => `<h3>${s.heading}</h3>${s.html}`).join("");
  return sanitizeDescription(list + body);
}

/** "Gemeinschaftspraxis Dr. med. Albert Wicht": the board names the trainer, not the practice. */
export function employerOf(d: Pick<Detail, "institution" | "trainer" | "organisation">): string | undefined {
  if (d.organisation) return d.organisation;
  if (!d.trainer) return undefined;
  const kind = d.institution.replace(/ Einrichtung$/, "");
  return /praxis|MVZ/i.test(kind) ? `${kind} ${d.trainer}` : d.trainer;
}

/** Training posts in practices (and a few hospitals) from the Koordinierungsstelle Allgemeinmedizin's job board for Bavaria. */
export const kosta: Fetcher<RawJob> = {
  name: "kosta",

  async fetch(_company, previous) {
    const known = new Map(previous.filter((j) => j.descriptionHtml).map((j) => [j.id, j]));
    const jobs: RawJob[] = parseList(await getText(BASE)).map((l) => ({ ...l, previous: known.get(`kosta:${l.id}`) }));
    await mapLimit(
      jobs.filter((j) => !j.previous),
      2,
      async (job) => {
        try {
          job.detail = parseDetail(await getText(detailUrl(job.id)));
        } catch (err) {
          console.warn(`[kosta] no details for ${job.id}: ${err instanceof Error ? err.message : err}`);
        }
      },
    );
    return jobs;
  },

  normalize(raw, company) {
    const d = raw.detail;
    const prev = raw.previous;
    const field = d?.field || "Allgemeinmedizin";
    const title = `Weiterbildungsassistent/in ${field}`;
    const city = d?.city ?? raw.district;
    const location = city ? germanLocation(city, stateForPostalCode(d?.postcode) ?? stateForName("Bayern")) : undefined;
    return {
      id: `kosta:${raw.id}`,
      originalId: raw.id,
      company: company.key,
      employer: d ? employerOf(d) : prev?.employer,
      title: prev && !d ? prev.title : title,
      locations: d ? (location ? [location] : []) : (prev?.locations ?? []),
      remote: false,
      department: raw.institution || undefined,
      category: MEDICINE,
      specialty: specialtyOf(field) ?? prev?.specialty,
      level: levelOf(title),
      descriptionHtml: d ? detailHtml(d) : (prev?.descriptionHtml ?? ""),
      applyUrl: detailUrl(raw.id),
      postedAt: isoDate(d?.received) ?? prev?.postedAt,
      source: "kosta",
    };
  },
};
