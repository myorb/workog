/**
 * Filtering, ranking and counting over the rows of Workog's job index
 * (src/lib/job-index.ts). Pure functions: data.ts loads the rows.
 */
import type { ApiIndex, MedicineRow, Section, TechRow, Term } from "../../../src/lib/job-index.ts";
import { atomInText, CITY_ALIASES, COUNTRY_ALIASES, STATE_ALIASES, fold, type Part, parseQuery, partMatches, slugOf } from "./query.ts";

export { fold };

export type Row = (TechRow & { section: "tech" }) | (MedicineRow & { section: "medicine" });
export type Vocab = ApiIndex["vocab"];

/**
 * What a search asks for. Every filter but `section`, `query`, `remote` and `posted_within_days`
 * takes several values in one string, e.g. "berlin, munich": a job matching any of them passes.
 */
export interface Filters {
  section?: Section;
  query?: string;
  company?: string;
  employer?: string;
  country?: string;
  city?: string;
  state?: string;
  location?: string;
  remote?: boolean;
  technology?: string;
  category?: string;
  employment?: string;
  specialty?: string;
  level?: string;
  posted_within_days?: number;
}

export const groupings = ["company", "employer", "country", "city", "state", "technology", "category", "employment", "remote", "specialty", "level"] as const;
export type Grouping = (typeof groupings)[number];

/** A filter value that names nothing Workog knows; the message lists close matches */
export class FilterError extends Error {}

type Aliases = Record<string, string[]>;

/** The term a value names, by slug, by name or by another name people use for it */
function lookup<T extends Term>(value: string, terms: T[], aliases: Aliases = {}): T | undefined {
  const slug = slugOf(value);
  return terms.find((t) => t.slug === slug || slugOf(t.name) === slug || (aliases[t.slug]?.some((a) => slugOf(a) === slug) ?? false));
}

/** The term a value names; an unknown value is an error that lists the close ones */
export function resolve<T extends Term>(kind: string, value: string, terms: T[], hint = "", aliases: Aliases = {}): T {
  const found = lookup(value, terms, aliases);
  if (found) return found;
  const slug = slugOf(value);
  const close = terms.filter((t) => slug && (t.slug.includes(slug) || slug.includes(t.slug) || slugOf(t.name).includes(slug))).slice(0, 10);
  const list = close.length ? close : terms.slice(0, 40);
  throw new FilterError(
    `No ${kind} "${value}" on Workog. ${close.length ? "Did you mean" : "Known values include"}: ${list.map((t) => `${t.slug} (${t.name})`).join(", ")}.${hint}`,
  );
}

/** The values in a filter: "berlin, munich", "rust or go", "a | b". Place and employer names keep their commas ("Austin, TX"). */
export function valuesIn(value: string, commas = true): string[] {
  return value
    .split(commas ? /\s*[,;|]\s*|\s+(?:or|oder)\s+/i : /\s*[;|]\s*|\s+(?:or|oder)\s+/i)
    .map((v) => v.trim())
    .filter(Boolean);
}

/** The terms a filter names; a value that is one term's whole name ("Washington, DC") is not split */
function resolveAll<T extends Term>(kind: string, value: string, terms: T[], hint = "", aliases: Aliases = {}): T[] {
  const whole = lookup(value, terms, aliases);
  if (whole) return [whole];
  const values = valuesIn(value);
  return (values.length ? values : [value]).map((v) => resolve(kind, v, terms, hint, aliases));
}

/** The slugs a filter names */
const slugsOf = <T extends Term>(...args: Parameters<typeof resolveAll<T>>) => new Set(resolveAll(...args).map((t) => t.slug));

const MEDICINE_ONLY = ["specialty", "level", "state"] as const;
const TECH_ONLY = ["technology", "category", "employment"] as const;

/** The sections a search covers: as asked, else the one its filters belong to, else both */
export function sectionsFor(filters: Filters, vocab: Vocab): Section[] {
  const medicine = MEDICINE_ONLY.filter((k) => filters[k] !== undefined);
  const tech = TECH_ONLY.filter((k) => filters[k] !== undefined);
  if (medicine.length && tech.length) throw new FilterError(`${medicine.join(", ")} apply to medical jobs and ${tech.join(", ")} to tech jobs; search one section at a time.`);
  // companies from both sections imply neither
  const companies = filters.company ? [...new Set(resolveAll("company", filters.company, vocab.companies).map((c) => c.section))] : [];
  const company = companies.length === 1 ? companies[0] : undefined;
  const implied = company ?? (medicine.length ? "medicine" : tech.length ? "tech" : undefined);
  if (filters.section && implied && filters.section !== implied) {
    throw new FilterError(`The filters given (${[...medicine, ...tech, ...(company ? ["company"] : [])].join(", ")}) only match ${implied} jobs, but section is "${filters.section}".`);
  }
  const section = filters.section ?? implied;
  return section ? [section] : ["tech", "medicine"];
}

export interface Compiled {
  sections: Section[];
  /** the text query's parts, which must all match; none without a query */
  parts: Part[];
  /** the query as typed, folded */
  phrase: string;
  /** every filter but the text query */
  test(row: Row): boolean;
  /** what a text query is matched against: the title, employer, company and locations, folded */
  text(row: Row): string;
}

const LOCATION_HINT = ' To match any place by name, use "location" instead.';

/** Turns filter values into slugs once, and a test for each row */
export function compile(filters: Filters, vocab: Vocab, now = Date.now()): Compiled {
  const sections = sectionsFor(filters, vocab);
  const tests: ((row: Row) => boolean)[] = [];
  const add = (test: (row: Row) => boolean) => tests.push(test);
  const { query, employer, location } = filters;

  if (filters.company) {
    const companies = slugsOf("company", filters.company, vocab.companies);
    add((r) => companies.has(r.company));
  }
  if (employer) {
    const names = valuesIn(fold(employer), false);
    add((r) => {
      const text = fold(r.employer ?? companyName(vocab, r.company));
      return names.some((name) => text.includes(name));
    });
  }
  if (filters.country) {
    const all = [...vocab.countries, ...vocab.medicineCountries.filter((m) => !vocab.countries.some((c) => c.slug === m.slug))];
    const countries = slugsOf("country", filters.country, all, LOCATION_HINT, COUNTRY_ALIASES);
    add((r) => (r.section === "tech" ? (r.countries?.some((c) => countries.has(c)) ?? false) : r.country !== undefined && countries.has(r.country)));
  }
  if (filters.city) {
    // tech rows carry city slugs from a fixed list; medicine rows the first location's city name
    // (only tech cities are listed, so an unknown city is an error only when medical jobs are left out)
    const whole = lookup(filters.city, vocab.cities, CITY_ALIASES);
    const known = new Set<string>();
    const names = new Set<string>();
    for (const value of whole ? [filters.city] : valuesIn(filters.city)) {
      const city = lookup(value, vocab.cities, CITY_ALIASES);
      if (!city && !sections.includes("medicine")) resolve("city", value, vocab.cities, LOCATION_HINT, CITY_ALIASES);
      names.add(slugOf(value));
      if (!city) continue;
      known.add(city.slug);
      for (const name of [city.name, ...(CITY_ALIASES[city.slug] ?? [])]) names.add(slugOf(name));
    }
    add((r) => (r.section === "tech" ? (r.cities?.some((c) => known.has(c)) ?? false) : r.city !== undefined && names.has(slugOf(r.city))));
  }
  if (filters.state) {
    const states = slugsOf("German state", filters.state, vocab.states, LOCATION_HINT, STATE_ALIASES);
    add((r) => r.section === "medicine" && r.state !== undefined && states.has(r.state));
  }
  if (location) {
    const places = valuesIn(fold(location), false);
    add((r) => r.locations.some((l) => places.some((place) => fold(l).includes(place))));
  }
  if (filters.remote !== undefined) add((r) => r.remote === filters.remote);
  if (filters.technology) {
    const technologies = slugsOf("technology", filters.technology, vocab.technologies);
    add((r) => r.section === "tech" && (r.technologies?.some((t) => technologies.has(t)) ?? false));
  }
  if (filters.category) {
    const categories = slugsOf("category", filters.category, vocab.categories);
    add((r) => r.section === "tech" && categories.has(r.category ?? "other"));
  }
  if (filters.employment) {
    const types = slugsOf("employment type", filters.employment, vocab.employment.map((slug) => ({ slug, name: slug })));
    add((r) => r.section === "tech" && types.has(r.employment));
  }
  if (filters.specialty) {
    const specialties = slugsOf("specialty", filters.specialty, vocab.specialties);
    add((r) => r.section === "medicine" && r.specialty !== undefined && specialties.has(r.specialty));
  }
  if (filters.level) {
    const levels = slugsOf("career level", filters.level, vocab.levels);
    add((r) => r.section === "medicine" && r.level !== undefined && levels.has(r.level));
  }
  if (filters.posted_within_days !== undefined) {
    const since = new Date(now - filters.posted_within_days * 86_400_000).toISOString().slice(0, 10);
    add((r) => r.firstSeen >= since);
  }

  return {
    sections,
    parts: query ? parseQuery(query, vocab, sections) : [],
    phrase: query ? fold(query) : "",
    test: (row) => tests.every((t) => t(row)),
    text: (row) => haystack(row, vocab),
  };
}

const haystacks = new WeakMap<Row, string>();

/** What a text query searches: title, employer, company and locations */
function haystack(row: Row, vocab: Vocab): string {
  let text = haystacks.get(row);
  if (text === undefined) {
    text = fold([row.title, row.employer ?? "", companyName(vocab, row.company), ...row.locations].join(" | "));
    haystacks.set(row, text);
  }
  return text;
}

const names = new WeakMap<Vocab, Map<string, string>>();

export function companyName(vocab: Vocab, key: string): string {
  let map = names.get(vocab);
  if (!map) names.set(vocab, (map = new Map(vocab.companies.map((c) => [c.slug, c.name]))));
  return map.get(key) ?? key;
}

/** Newest first: by the day Workog first saw the job, then the posting's own date */
const byNewest = (a: Row, b: Row) => b.firstSeen.localeCompare(a.firstSeen) || (b.posted ?? "").localeCompare(a.posted ?? "");

/** How well a job's title answers the query: a part found in the title counts, the whole query in it counts most */
function titleScore(row: Row, compiled: Compiled): number {
  const title = fold(row.title);
  return (title.includes(compiled.phrase) ? compiled.parts.length + 1 : 0) + compiled.parts.filter((p) => p.atoms.some((a) => atomInText(a, title))).length;
}

function ranked(found: Row[], compiled: Compiled): Row[] {
  if (!compiled.parts.length) return found.sort(byNewest);
  const scores = new Map(found.map((r) => [r, titleScore(r, compiled)]));
  return found.sort((a, b) => scores.get(b)! - scores.get(a)! || byNewest(a, b));
}

/** Matching rows, best first: with a text query, title matches lead; otherwise newest first */
export function search(rows: Row[], compiled: Compiled): Row[] {
  return ranked(rows.filter((r) => compiled.test(r) && compiled.parts.every((p) => partMatches(p, r, compiled.text(r)))), compiled);
}

export interface Closest {
  /** how many of the query's parts each returned job matches */
  matched: number;
  of: number;
  /** the parts none of the returned jobs match */
  missing: string[];
}

/**
 * `search`, but a text query no job matches in full gives the jobs that match most of it,
 * so "senior cobol engineer berlin" still shows what is close and says what was not found.
 */
export function searchClosest(rows: Row[], compiled: Compiled): { rows: Row[]; closest?: Closest } {
  const exact = search(rows, compiled);
  if (exact.length || compiled.parts.length < 2) return { rows: exact };
  let best = 0;
  let found: Row[] = [];
  for (const row of rows) {
    if (!compiled.test(row)) continue;
    const text = compiled.text(row);
    const matched = compiled.parts.filter((p) => partMatches(p, row, text)).length;
    if (matched > best) [best, found] = [matched, []];
    if (matched === best && best > 0) found.push(row);
  }
  if (!found.length) return { rows: [] };
  const missing = compiled.parts.filter((p) => !found.some((r) => partMatches(p, r, compiled.text(r)))).map((p) => p.label);
  return { rows: ranked(found, compiled), closest: { matched: best, of: compiled.parts.length, missing } };
}

/** The values a row has for a grouping; a job in two cities counts in both */
export function valuesOf(row: Row, by: Grouping, vocab: Vocab): string[] {
  const one = (v: string | undefined) => (v ? [v] : []);
  switch (by) {
    case "company":
      return [row.company];
    case "employer":
      return [row.employer ?? companyName(vocab, row.company)];
    case "remote":
      return [row.remote ? "remote" : "not remote"];
    case "country":
      return row.section === "tech" ? (row.countries ?? []) : one(row.country);
    case "city":
      return row.section === "tech" ? (row.cities ?? []) : one(row.city);
    case "state":
      return row.section === "medicine" ? one(row.state) : [];
    case "technology":
      return row.section === "tech" ? (row.technologies ?? []) : [];
    case "category":
      return row.section === "tech" ? [row.category ?? "other"] : [];
    case "employment":
      return row.section === "tech" ? [row.employment] : [];
    case "specialty":
      return row.section === "medicine" ? one(row.specialty) : [];
    case "level":
      return row.section === "medicine" ? one(row.level) : [];
  }
}

/** The display name for a grouping's value */
export function labelOf(value: string, by: Grouping, vocab: Vocab): string {
  const lists: Partial<Record<Grouping, Term[]>> = {
    company: vocab.companies,
    country: [...vocab.countries, ...vocab.medicineCountries],
    city: vocab.cities,
    state: vocab.states,
    technology: vocab.technologies,
    category: vocab.categories,
    specialty: vocab.specialties,
    level: vocab.levels,
  };
  return lists[by]?.find((t) => t.slug === value)?.name ?? value;
}

/** Jobs per value of a grouping, most first, and how many jobs have no value */
export function count(rows: Row[], by: Grouping, vocab: Vocab): { counts: [string, number][]; unset: number } {
  const counts = new Map<string, number>();
  let unset = 0;
  for (const row of rows) {
    const values = valuesOf(row, by, vocab);
    if (!values.length) unset++;
    for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  return { counts: [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])), unset };
}
