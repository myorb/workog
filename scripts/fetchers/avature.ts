import type { CompanyConfig, Job } from "../../src/lib/schema.ts";
import { categorize, decodeEntities, isRemote, sanitizeDescription } from "../../src/lib/normalize.ts";
import { getText, mapLimit } from "./http.ts";
import type { Fetcher } from "./types.ts";

/** A job in an Avature portal's search results. */
export interface Listing {
  /** the number that ends the job's URL */
  id: string;
  title: string;
  url: string;
  /** "Gurugram, Haryana, India", the one place the results show */
  location?: string;
  /** field of work, e.g. "Research & Development" */
  family?: string;
}

/** What a job's own page adds to its listing. */
export interface Detail {
  /** the labelled fields above the text, e.g. "Work mode" → "Office/Site only" */
  fields: Record<string, string>;
  locations: string[];
  descriptionHtml: string;
}

type RawJob = Listing & { detail?: Detail; previous?: Job };

/** One keyword of a search and whether the job has to have it. */
export interface Term {
  word: string;
  has: boolean;
}

/** A search lists no more than about this many jobs; a request past it fails with HTTP 500 */
const CAP = 2_000;

/**
 * Words that split a search too big to page through, tried in this order. Any
 * word works, since a job either has it or doesn't; these are common enough in
 * postings to split them into parts of useful size.
 */
export const SPLIT_WORDS = ["experience", "engineering", "software", "customer", "management", "design", "sales", "data", "project", "team"];

/**
 * Each new job costs a request for its page, and the portal answers a burst of
 * a few thousand requests with HTTP 406 "try again later" for every page. So a
 * run reads only this many job pages, a few at a time, and the first runs leave
 * the rest listed without text for the next ones to fill. AVATURE_MAX_DETAILS
 * raises the cap for a one-off backfill.
 */
const MAX_DETAILS_PER_RUN = Number(process.env.AVATURE_MAX_DETAILS) || 600;

/** After this many job pages in a row fail, the portal is refusing requests: stop asking for this run */
const MAX_FAILURES_IN_A_ROW = 5;

/** If more of the sampled jobs than this are missing from the keyword searches, the searches don't cover every job */
const MAX_MISSING_SAMPLES = 2;

const text = (html: string) =>
  decodeEntities(html.replace(/<[^>]+>/g, " ").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))))
    .replace(/\s+/g, " ")
    .trim();

/** The jobs on a results page. */
export function parseList(html: string): Listing[] {
  const jobs = new Map<string, Listing>();
  for (const row of html.split(/<article class="article article--result/).slice(1)) {
    const link = row.match(/<a class="link" href="([^"]*\/JobDetail\/(?:[^"/]+\/)?(\d+))"[^>]*>([\s\S]*?)<\/a>/);
    if (!link) continue;
    const part = (name: string) => text(row.match(new RegExp(`list-item-${name}">([^<]*)<`))?.[1] ?? "");
    const location = [part("jobCity"), part("jobState"), part("jobCountry")].filter(Boolean).join(", ");
    const id = link[2]!;
    if (!jobs.has(id)) {
      jobs.set(id, { id, title: text(link[3]!), url: decodeEntities(link[1]!), location: location || undefined, family: part("family") || undefined });
    }
  }
  return [...jobs.values()];
}

/**
 * The names of the portal's paging parameters and its page size, read from the
 * link to the next page ("?folderRecordsPerPage=6&folderOffset=6"). The portal
 * ignores a bigger page size. Undefined when the results fit on one page.
 */
export function parsePaging(html: string): { prefix: string; size: number } | undefined {
  const m = html.match(/SearchJobs\/?\?(\w+?)RecordsPerPage=(\d+)&(?:amp;)?\1Offset=\d+/);
  return m ? { prefix: m[1]!, size: Number(m[2]) } : undefined;
}

/** "08-Dec-2026" → "2026-12-08T00:00:00.000Z" */
export function parseDate(value: string | undefined): string | undefined {
  const m = value?.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/);
  if (!m) return undefined;
  const month = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"].indexOf(m[2]!.toLowerCase());
  return month < 0 ? undefined : new Date(Date.UTC(Number(m[3]), month, Number(m[1]))).toISOString();
}

/** A job page's labelled fields, its places and the text under them. */
export function parseDetail(html: string): Detail {
  const [, head = "", ...rest] = html.split(/<article class="article article--details/);
  const fields: Record<string, string> = {};
  let locations: string[] = [];
  const field = /article__content__view__field__label"[^>]*>([\s\S]*?)<\/div>\s*<div class="article__content__view__field__value"[^>]*>([\s\S]*?)<\/div>/g;
  for (const [, label, value] of head.matchAll(field)) {
    const places = [...value!.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].map((m) => text(m[1]!).split(/\s+-\s+/).join(", "));
    if (places.length) locations = [...new Set(places.filter(Boolean))];
    else fields[text(label!)] = text(value!);
  }
  const descriptionHtml = sanitizeDescription(rest.map((article) => article.slice(article.indexOf(">") + 1).split("</article>")[0]).join(""));
  return { fields, locations, descriptionHtml };
}

/** "experience AND NOT engineering", the portal's keyword syntax. */
export const queryOf = (terms: Term[]) => terms.map((t) => (t.has ? t.word : `NOT ${t.word}`)).join(" AND ");

/**
 * The searches that split `terms` further. The first split uses two words: a
 * one-word search matches more loosely than the same word in an AND
 * expression, so a search and the two that add a word to it only cover the
 * same jobs when all three are AND expressions.
 */
export function splitTerms(terms: Term[], words = SPLIT_WORDS): Term[][] | undefined {
  const next = words.slice(terms.length, terms.length === 0 ? 2 : terms.length + 1);
  if (next.length < (terms.length === 0 ? 2 : 1)) return undefined;
  return next.reduce<Term[][]>((all, word) => all.flatMap((t) => [[...t, { word, has: true }], [...t, { word, has: false }]]), [terms]);
}

/** "https://jobs.siemens.com/en_US/externaljobs" without a trailing slash. */
function portal(company: CompanyConfig): string {
  if (!company.careersUrl) throw new Error(`${company.key}: avature source needs careersUrl, the portal's address up to its name`);
  return company.careersUrl.replace(/\/+$/, "");
}

/**
 * Every job the portal's search lists. The search has no API and no filter
 * that can be used without the page's scripts, and stops at about 2,000
 * results, so a bigger portal is searched once per combination of keywords
 * ("experience AND NOT engineering"), adding a keyword to any search that
 * still reaches the cap. Each job matches exactly one of the searches.
 */
export async function listAll(company: CompanyConfig): Promise<Listing[]> {
  const base = portal(company);
  const first = await getText(`${base}/SearchJobs`);
  const paging = parsePaging(first);
  if (!paging) return parseList(first);

  const { prefix, size } = paging;
  /** the last page a search can have */
  const last = Math.floor((CAP - 1) / size) * size;
  const pages = new Map<string, Listing[]>();
  const page = async (terms: Term[], offset: number): Promise<Listing[]> => {
    const url = new URL(`${base}/SearchJobs/`);
    if (terms.length) url.searchParams.set("search", queryOf(terms));
    // a fixed order, so jobs don't move between pages while they are read
    url.searchParams.set(`${prefix}Sort`, "postedDate");
    url.searchParams.set(`${prefix}SortDirection`, "DESC");
    url.searchParams.set(`${prefix}RecordsPerPage`, String(size));
    url.searchParams.set(`${prefix}Offset`, String(offset));
    const key = url.toString();
    if (!pages.has(key)) pages.set(key, parseList(await getText(key)));
    return pages.get(key)!;
  };

  /** The searches under the cap that together cover `terms`. */
  const slices = async (terms: Term[]): Promise<Term[][]> => {
    if (!(await page(terms, last)).length) return [terms];
    const parts = splitTerms(terms);
    if (!parts) throw new Error(`${company.key}: "${queryOf(terms)}" lists ${CAP}+ jobs and no keyword is left to split it`);
    return (await mapLimit(parts, 2, slices)).flat();
  };

  /** Every page of a search under the cap: finds its last page by bisection, then reads the rest a few at a time. */
  const listSlice = async (terms: Term[]): Promise<Listing[]> => {
    if (!(await page(terms, 0)).length) return [];
    let lo = 0;
    let hi = last;
    while (hi - lo > size) {
      const mid = Math.round((lo + hi) / 2 / size) * size;
      if ((await page(terms, mid)).length) lo = mid;
      else hi = mid;
    }
    const offsets = Array.from({ length: lo / size + 1 }, (_, i) => i * size);
    return (await mapLimit(offsets, 3, (offset) => page(terms, offset))).flat();
  };

  const parts = await slices([]);
  const jobs = new Map<string, Listing>();
  for (const terms of parts) for (const job of await listSlice(terms)) if (!jobs.has(job.id)) jobs.set(job.id, job);

  if (parts.length > 1) {
    // the keyword searches should list what the plain search does: check its first and last pages
    const sample = [...parseList(first), ...(await page([], last))];
    const missing = sample.filter((j) => !jobs.has(j.id));
    if (missing.length > MAX_MISSING_SAMPLES) {
      throw new Error(`${company.key}: the keyword searches miss ${missing.length} of ${sample.length} sampled jobs (${missing.map((j) => j.id).join(", ")})`);
    }
  }
  return [...jobs.values()];
}

/**
 * Jobs from an Avature careers portal (Siemens: jobs.siemens.com/en_US/externaljobs).
 * Avature portals are themed per customer, so the page patterns here are the
 * Siemens portal's; another portal may need its own.
 */
export const avature: Fetcher<RawJob> = {
  name: "avature",

  /** Lists every job, then reads the pages of jobs not stored with their text on an earlier run, up to the cap. */
  async fetch(company, previous) {
    const known = new Map(previous.filter((j) => j.descriptionHtml).map((j) => [j.id, j]));
    const jobs: RawJob[] = (await listAll(company)).map((j) => ({ ...j, previous: known.get(`avature:${company.key}:${j.id}`) }));
    let failures = 0;
    await mapLimit(jobs.filter((j) => !j.previous).slice(0, MAX_DETAILS_PER_RUN), 2, async (job) => {
      if (failures >= MAX_FAILURES_IN_A_ROW) return;
      try {
        job.detail = parseDetail(await getText(job.url));
        failures = 0;
      } catch (err) {
        // listed without its text; the next run asks again
        console.warn(`[${company.key}] no page for ${job.id}: ${err instanceof Error ? err.message : err}`);
        if (++failures === MAX_FAILURES_IN_A_ROW) console.warn(`[${company.key}] ${failures} job pages failed in a row; leaving the rest for the next run`);
      }
    });
    return jobs;
  },

  normalize(raw, company) {
    const { detail, previous } = raw;
    const locations = detail?.locations.length ? detail.locations : (previous?.locations ?? (raw.location ? [raw.location] : []));
    const department = raw.family ?? detail?.fields["Field of work"] ?? previous?.department;
    return {
      id: `avature:${company.key}:${raw.id}`,
      originalId: raw.id,
      company: company.key,
      title: raw.title,
      locations,
      remote: detail ? /^remote/i.test(detail.fields["Work mode"] ?? "") || isRemote(raw.title, ...locations) : (previous?.remote ?? isRemote(raw.title, ...locations)),
      department,
      category: categorize(raw.title, department),
      descriptionHtml: detail?.descriptionHtml ?? previous?.descriptionHtml ?? "",
      applyUrl: raw.url,
      postedAt: parseDate(detail?.fields["Posted since"]) ?? previous?.postedAt,
      source: "avature",
    };
  },
};
