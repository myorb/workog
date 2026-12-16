/**
 * The questions and answers on a hub page, written from the numbers the page
 * already shows: how many jobs, where, who is hiring, what they ask for.
 * Faq.astro prints them and sends the same text as FAQPage markup. A question
 * is left out when the page has no data to answer it, and a thin page gets none.
 */
import { MIN_INDEX_JOBS } from "./constants.ts";
import { formatDate } from "./format.ts";
import { t } from "./i18n.ts";
import { formatNumber, type Lang } from "./locale.ts";

export interface FaqItem {
  question: string;
  answer: string;
}

type Counted = { label: string; count: number };

/** How many entries an answer names */
const TOP = 3;
/** Fewer questions than this is not worth a section */
const MIN_ITEMS = 2;

const top = (links: Counted[], lang: Lang, limit = TOP) => links.slice(0, limit).map((l) => `${l.label} (${formatNumber(l.count, lang)})`);

function compact(total: number, items: (FaqItem | false | undefined)[]): FaqItem[] {
  if (total < MIN_INDEX_JOBS) return [];
  const kept = items.filter((i): i is FaqItem => !!i);
  return kept.length >= MIN_ITEMS ? kept : [];
}

interface Common {
  name: string;
  total: number;
  /** when the jobs were last checked, as an ISO date */
  date?: string;
}

export function techFaq(lang: Lang, d: Common & { countries: Counted[]; cities: Counted[]; companies: Counted[]; remote: number }): FaqItem[] {
  const f = t(lang).faq.tech;
  const places = d.cities.length ? d.cities : d.countries;
  return compact(d.total, [
    { question: f.count.q(d.name), answer: f.count.a(d.total, d.name, d.countries.length, d.companies.length, d.date && formatDate(d.date, lang)) },
    d.companies.length > 0 && { question: f.companies.q(d.name), answer: f.companies.a(d.name, top(d.companies, lang)) },
    places.length > 0 && { question: f.places.q(d.name), answer: f.places.a(d.name, top(places, lang)) },
    d.remote > 0 && { question: f.remote.q(d.name), answer: f.remote.a(d.remote, d.total, d.name) },
  ]);
}

export function companyFaq(lang: Lang, d: Common & { cities: Counted[]; technologies: Counted[]; remote: number }): FaqItem[] {
  const f = t(lang).faq.company;
  return compact(d.total, [
    { question: f.count.q(d.name), answer: f.count.a(d.total, d.name, d.date && formatDate(d.date, lang)) },
    d.cities.length > 0 && { question: f.places.q(d.name), answer: f.places.a(d.name, top(d.cities, lang)) },
    d.technologies.length > 0 && { question: f.technologies.q(d.name), answer: f.technologies.a(d.name, top(d.technologies, lang, 5)) },
    d.remote > 0 && { question: f.remote.q(d.name), answer: f.remote.a(d.remote, d.total, d.name) },
    { question: f.apply.q(d.name), answer: f.apply.a() },
  ]);
}

export function countryFaq(lang: Lang, d: Common & { cities: Counted[]; companies: Counted[]; technologies: Counted[]; remote: number }): FaqItem[] {
  const f = t(lang).faq.country;
  return compact(d.total, [
    { question: f.count.q(d.name), answer: f.count.a(d.total, d.name, d.date && formatDate(d.date, lang)) },
    d.cities.length > 0 && { question: f.cities.q(d.name), answer: f.cities.a(d.name, top(d.cities, lang)) },
    d.companies.length > 0 && { question: f.companies.q(d.name), answer: f.companies.a(d.name, top(d.companies, lang)) },
    d.technologies.length > 0 && { question: f.technologies.q(d.name), answer: f.technologies.a(d.name, top(d.technologies, lang, 5)) },
    d.remote > 0 && { question: f.remote.q(d.name), answer: f.remote.a(d.remote, d.total, d.name) },
  ]);
}

export function specialtyFaq(lang: Lang, d: Common & { places: Counted[]; levels: Counted[] }): FaqItem[] {
  const f = t(lang).faq.specialty;
  return compact(d.total, [
    { question: f.count.q(d.name), answer: f.count.a(d.total, d.name, d.date && formatDate(d.date, lang)) },
    d.places.length > 0 && { question: f.places.q(d.name), answer: f.places.a(d.name, top(d.places, lang)) },
    d.levels.length > 0 && { question: f.levels.q(d.name), answer: f.levels.a(d.name, top(d.levels, lang, 4)) },
  ]);
}

export function hospitalFaq(lang: Lang, d: Common & { specialties: Counted[]; levels: Counted[] }): FaqItem[] {
  const f = t(lang).faq.hospital;
  return compact(d.total, [
    { question: f.count.q(d.name), answer: f.count.a(d.total, d.name, d.date && formatDate(d.date, lang)) },
    d.specialties.length > 0 && { question: f.specialties.q(d.name), answer: f.specialties.a(d.name, top(d.specialties, lang)) },
    d.levels.length > 0 && { question: f.levels.q(d.name), answer: f.levels.a(d.name, top(d.levels, lang, 4)) },
    { question: f.apply.q(d.name), answer: f.apply.a() },
  ]);
}
