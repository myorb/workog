import type { Job } from "../../src/lib/schema.ts";
import { germanLocation, levelOf, MEDICINE, specialtyOf, stateForName, stateForPostalCode } from "../../src/lib/medicine.ts";
import { sanitizeDescription } from "../../src/lib/normalize.ts";
import { getText, mapLimit } from "./http.ts";
import type { Fetcher } from "./types.ts";

const ORIGIN = "https://www.hausaerzte-bayern.de";
const LIST_URL = `${ORIGIN}/angebote/karriere/praxis-und-stellenboerse`;

/** A card on the board's list page, with the tags its filters use. */
export interface Listing {
  /** the number in ".../praxis-und-stellenboerse/3878-…" */
  id: string;
  url: string;
  title: string;
  /** "Angebot" (offer) or "Gesuch" (request) */
  kind: string;
  /** "Anstellung-als-Hausärztin/Hausarzt", "Hausarztpraxis", "KV-Sitz", "Famulatur-/-Praktikum", … */
  topic: string;
  /** the Landkreis, e.g. "Augsburg" */
  district: string;
}

export interface Detail {
  title: string;
  bodyHtml: string;
  start?: string;
  district?: string;
  /** first line of the contact block: a doctor or a practice */
  contact?: string;
  postcode?: string;
  city?: string;
}

type RawJob = Listing & { detail?: Detail; previous?: Job };

const ENTITIES: Record<string, string> = { auml: "ä", ouml: "ö", uuml: "ü", Auml: "Ä", Ouml: "Ö", Uuml: "Ü", szlig: "ß", nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', euro: "€" };
const decode = (s: string) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, name) => ENTITIES[name] ?? m);
const lines = (html: string) =>
  decode(html.replace(/<(br|\/p|\/div|\/li)\b[^>]*>/gi, "\n").replace(/<[^>]+>/g, " "))
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);
const text = (html: string) => lines(html).join(" ");

/** Every card on the list page; the tags sit on the wrapper before each card's link. */
export function parseList(html: string): Listing[] {
  const out = new Map<string, Listing>();
  for (const card of html.split(/(?=data-tag-1=")/).slice(1)) {
    const tags = card.match(/^data-tag-1="([^"]*)"\s+data-tag-2="([^"]*)"\s+data-tag-3="([^"]*)"/);
    const link = card.match(/href="(\/angebote\/karriere\/praxis-und-stellenboerse\/(\d+)-[^"]*)"/);
    const title = card.match(/<div class="el-content[^"]*">([\s\S]*?)<\/div>/)?.[1];
    if (!tags || !link || out.has(link[2]!)) continue;
    out.set(link[2]!, { id: link[2]!, url: ORIGIN + link[1], title: text(title ?? ""), kind: decode(tags[1]!), topic: decode(tags[2]!), district: decode(tags[3]!) });
  }
  return [...out.values()];
}

/** The text under a sidebar heading ("Kreis(e)", "Beginn", "Kontaktdaten"). */
function sidebar(html: string, heading: string): string | undefined {
  const re = new RegExp(`<div class="uk-h4[^"]*">\\s*${heading}\\s*</div>\\s*<div class="uk-panel uk-margin-small">([\\s\\S]*?)</div>`, "i");
  return html.match(re)?.[1];
}

export function parseDetail(raw: string): Detail {
  const html = raw.replace(/<script[\s\S]*?<\/script>/gi, "");
  const title = text(html.match(/<h2 class="uk-h1[^"]*">([\s\S]*?)<\/h2>/)?.[1] ?? "");
  const bodyHtml = html.match(/<div class="uk-width-2-3@m">[\s\S]*?<div class="uk-panel uk-margin-medium">([\s\S]*?)<\/div>\s*<\/div>\s*<\/div>/)?.[1] ?? "";
  const contact = lines(sidebar(html, "Kontaktdaten") ?? "");
  const pcLine = contact.find((l) => /^\d{5}\s/.test(l));
  const [postcode, ...cityParts] = pcLine ? pcLine.split(" ") : [];
  return {
    title,
    bodyHtml,
    start: text(sidebar(html, "Beginn") ?? "") || undefined,
    district: text(sidebar(html, "Kreis\\(e\\)") ?? "") || undefined,
    contact: contact[0],
    postcode,
    city: cityParts.join(" ") || undefined,
  };
}

/** Practices for sale, partnerships and KV seats are listed under the same topics as jobs. */
const SALE = /abzugeben|biete [a-zäöü]*praxis|abgabe|übergabe|uebergabe|nachfolger|übernahme|uebernahme|ihre eigene|arztsitz|kv-sitz|praxisräume|praxisraeume|verkauf|zu verkaufen|einstieg als partner|partner\/?in|partnerschaft/i;
const JOB = /weiterbildung|anstellung|angestellt|\bwba\b|\baiw\b|assistent|teilzeit|vollzeit|gesucht|sucht|verstärkung|sicherstellungsassistenz|vertretung/i;

/** A job offer, not a request, a practice for sale or a student placement. */
export function isJobListing(l: Pick<Listing, "kind" | "topic" | "title">): boolean {
  if (l.kind !== "Angebot") return false;
  if (/^Anstellung/i.test(l.topic)) return !SALE.test(l.title) || JOB.test(l.title);
  if (l.topic === "Hausarztpraxis") return !SALE.test(l.title);
  return false;
}

/** Drops a "Hausarztpraxis" offer whose text, not just its title, is about handing over the practice. */
export const isJobDetail = (d: Pick<Detail, "title" | "bodyHtml">) => {
  const all = `${d.title} ${text(d.bodyHtml)}`;
  return !SALE.test(all) || /weiterbildung|anstellung|angestellt|\bwba\b|\baiw\b|weiterbildungsassist|sicherstellungsassist/i.test(all);
};

/** "Praxis Dr. Christopher Buhlig": the contact is usually the doctor, so name it as their practice. */
export function employerOf(contact: string | undefined): string | undefined {
  if (!contact) return undefined;
  return /praxis|mvz|zentrum|ärzte|aerzte|hausärzt|medizin/i.test(contact) ? contact : `Praxis ${contact}`;
}

/** Job offers from practices on the Bayerischer Hausärztinnen- und Hausärzteverband's Praxis- und Stellenbörse. */
export const hausaerzteverband: Fetcher<RawJob> = {
  name: "hausaerzteverband",

  async fetch(_company, previous) {
    const known = new Map(previous.filter((j) => j.descriptionHtml).map((j) => [j.id, j]));
    const jobs: RawJob[] = parseList(await getText(LIST_URL))
      .filter(isJobListing)
      .map((l) => ({ ...l, previous: known.get(`hausaerzteverband:${l.id}`) }));
    await mapLimit(
      jobs.filter((j) => !j.previous),
      2,
      async (job) => {
        try {
          job.detail = parseDetail(await getText(job.url));
        } catch (err) {
          console.warn(`[hausaerzteverband] no page for ${job.id}: ${err instanceof Error ? err.message : err}`);
        }
      },
    );
    return jobs.filter((j) => !j.detail || j.topic !== "Hausarztpraxis" || isJobDetail(j.detail));
  },

  normalize(raw, company) {
    const d = raw.detail;
    const prev = raw.previous;
    const title = d?.title || raw.title;
    const city = d?.city ?? raw.district;
    const location = city ? germanLocation(city, stateForPostalCode(d?.postcode) ?? stateForName("Bayern")) : undefined;
    // the board is for family doctors; a title naming no specialty is still one
    const specialty = specialtyOf(title, d ? text(d.bodyHtml) : undefined) ?? "general-practice";
    return {
      id: `hausaerzteverband:${raw.id}`,
      originalId: raw.id,
      company: company.key,
      employer: d ? employerOf(d.contact) : prev?.employer,
      title,
      locations: d ? (location ? [location] : []) : (prev?.locations ?? []),
      remote: false,
      department: raw.topic.replace(/-/g, " "),
      category: MEDICINE,
      specialty: d ? specialty : (prev?.specialty ?? specialty),
      level: levelOf(title, d ? text(d.bodyHtml) : undefined) ?? prev?.level,
      descriptionHtml: d ? sanitizeDescription(d.bodyHtml + (d.start ? `<p><strong>Beginn:</strong> ${d.start}</p>` : "")) : (prev?.descriptionHtml ?? ""),
      applyUrl: raw.url,
      source: "hausaerzteverband",
    };
  },
};
