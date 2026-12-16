import { employmentTypeOf, type EmploymentType } from "./employment.ts";
import { countryCode } from "./i18n.ts";
import { medicineCountries } from "./medicine.ts";
import { nutsNames } from "./nuts-names.ts";
import { getCity, placesOf } from "./places.ts";
import type { Job, Salary } from "./schema.ts";

type Thing = Record<string, unknown>;

const employmentTypes: Record<EmploymentType, string> = {
  "full-time": "FULL_TIME",
  "part-time": "PART_TIME",
  contract: "CONTRACTOR",
  internship: "INTERN",
};

export const website = (site: URL, description: string): Thing => ({
  "@type": "WebSite",
  name: "Workog",
  url: site.href,
  description,
  publisher: { "@type": "Organization", name: "Workog", url: site.href, logo: new URL("/icon-512.png", site).href },
});

/** A schema.org object as JSON-LD script text; "</" inside JSON would close the script tag early */
export const ldJson = (data: Thing): string => JSON.stringify({ "@context": "https://schema.org", ...data }).replace(/</g, "\\u003c");

export const breadcrumbs = (items: { name: string; url: URL }[]): Thing => ({
  "@type": "BreadcrumbList",
  itemListElement: items.map((item, i) => ({ "@type": "ListItem", position: i + 1, name: item.name, item: item.url.href })),
});

/** Questions a page answers in its visible text, as FAQPage markup */
export const faqPage = (items: { question: string; answer: string }[]): Thing => ({
  "@type": "FAQPage",
  mainEntity: items.map((item) => ({ "@type": "Question", name: item.question, acceptedAnswer: { "@type": "Answer", text: item.answer } })),
});

/** Days a posting stays valid after the pipeline last saw it open */
const VALID_DAYS = 30;

/**
 * When Google should drop the posting if no newer build says otherwise. Every
 * run that sees the job moves lastSeenAt, so open jobs keep pushing it forward;
 * if the pipeline stops, or a capped company's job is no longer checked, the
 * posting expires instead of staying in Google for Jobs indefinitely.
 */
export const validThrough = (job: Pick<Job, "lastSeenAt">): string =>
  new Date(Date.parse(job.lastSeenAt) + VALID_DAYS * 24 * 60 * 60 * 1000).toISOString();

/** A posting's stated pay as schema.org MonetaryAmount: a single value, or a range */
export const baseSalary = (s: Salary): Thing => ({
  "@type": "MonetaryAmount",
  currency: s.currency,
  value: { "@type": "QuantitativeValue", ...(s.min === s.max ? { value: s.min } : { minValue: s.min, maxValue: s.max }), unitText: s.unit },
});

export interface Address {
  locality?: string;
  region?: string;
  /** ISO 3166-1 alpha-2 */
  country: string;
}

const medicineCountryByName = new Map(medicineCountries.map((c) => [c.name.toLowerCase(), c.slug]));

/** Lowercase, without accents or curly quotes, for matching names */
const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/[’‘]/g, "'").toLowerCase().trim();

// Countries as career sites and EURES spell them, in the languages they post in
const nameLangs = ["en", "de", "fr", "nl", "es", "it", "pt", "sv", "da", "nb", "fi", "pl", "cs", "hr", "hu"];
const countryAliases: Record<string, string> = {
  usa: "US", "u.s.": "US", "u.s.a.": "US", "united states of america": "US", us: "US",
  uk: "GB", "great britain": "GB", england: "GB", scotland: "GB", wales: "GB", "northern ireland": "GB",
  "czech republic": "CZ", turkey: "TR", tuerkiye: "TR", prc: "CN", "korea, republic of": "KR", korea: "KR", holland: "NL",
  russia: "RU", uae: "AE", ksa: "SA", vietnam: "VN", "hong kong sar": "HK",
};
const countryByName: Map<string, string> = (() => {
  const names = new Map(Object.entries(countryAliases));
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const codes = [...letters].flatMap((a) => [...letters].map((b) => a + b)).filter((c) => !/^(EU|EZ|UN|QO|ZZ|X[^K])$/.test(c));
  for (const lang of nameLangs) {
    const display = new Intl.DisplayNames([lang], { type: "region", fallback: "none" });
    for (const code of codes) {
      const name = display.of(code);
      if (name && name !== code && !names.has(fold(name))) names.set(fold(name), code);
    }
  }
  for (const c of medicineCountries) names.set(fold(c.name), countryCode(c.slug) ?? names.get(fold(c.name))!);
  return names;
})();

/** ISO code for a country named in full ("Czech Republic", "Nederland", "Türkiye") */
export const countryNamed = (name: string): string | undefined => countryByName.get(fold(name));

const usStateCodes = new Set("AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split(" "));
const usStateNames = new Set(
  "alabama alaska arizona arkansas california colorado connecticut delaware florida georgia hawaii idaho illinois indiana iowa kansas kentucky louisiana maine maryland massachusetts michigan minnesota mississippi missouri montana nebraska nevada new-hampshire new-jersey new-mexico new-york north-carolina north-dakota ohio oklahoma oregon pennsylvania rhode-island south-carolina south-dakota tennessee texas utah vermont virginia washington west-virginia wisconsin wyoming"
    .split(" ")
    .map((s) => s.replace(/-/g, " ")),
);
const caProvinceCodes = new Set("AB BC MB NB NL NS NT NU ON PE QC SK YT".split(" "));
/** The country a "City, ST" label's second part implies: a US state or a Canadian province */
const stateCountry = (part: string): string | undefined =>
  usStateCodes.has(part) || usStateNames.has(fold(part)) ? "US" : caProvinceCodes.has(part) ? "CA" : undefined;

/** EU region names, which EURES gives in place of a city when a posting names none ("Nord, France") */
const regionNames = new Set(Object.values(nutsNames).map((n) => n.toLowerCase()));
const notAPlace = /\b(remote|anywhere|multiple|various|hybrid|global|worldwide)\b/i;
/** Labels repeat a place in different case ("SEATTLE, WA"); keep a part's own case unless it is all caps */
const titleCase = (s: string) => (s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[\s-])\p{L}/gu, (c) => c.toUpperCase()) : s);

/**
 * A location label as a postal address, when one of its ends names a country
 * or a US state: "Seattle, WA, United States", "Bad Füssing, Bayern, Germany",
 * "Foster City, CA", and country first, "US, CA, Santa Clara". A country name
 * alone gives just the country. Other shapes ("London", "US-New York") give undefined.
 */
export function parseLocation(label: string): Address | undefined {
  const parts = label.split(",").map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) return undefined;
  if (parts.length === 1) {
    const country = countryNamed(parts[0]!);
    return country ? { country } : undefined;
  }
  const first = parts[0]!;
  const last = parts.at(-1)!;

  let country: string | undefined;
  let place: string[];
  if (parts.length === 2 && stateCountry(last)) {
    country = stateCountry(last);
    place = parts;
  } else {
    country = countryNamed(last);
    place = parts.slice(0, -1);
    if (!country && countryNamed(first)) {
      // country first, most specific last: "US, CA, Santa Clara", "India, Bengaluru"
      country = countryNamed(first);
      place = parts.slice(1).reverse();
    } else if (!country) {
      const found = placesOf([last]).countries;
      const slug = medicineCountryByName.get(last.toLowerCase()) ?? (found.size === 1 ? [...found][0]! : undefined);
      country = slug && countryCode(slug);
    }
  }
  if (!country) return undefined;
  const locality = titleCase(place[0]!);
  if (notAPlace.test(locality)) return { country };
  const region = place.length > 1 ? place.at(-1)! : undefined;
  // "Nord, France" names a region; "London, United Kingdom" is a region too, but also a city we know
  if (!region && regionNames.has(locality.toLowerCase()) && placesOf([locality]).cities.size === 0) return { region: locality, country };
  return { locality, ...(region && { region }), country };
}

/**
 * Every place a job names, as precise as its labels allow: the label's own
 * city and region when it parses, else a known city matched in it, else the
 * country alone. Duplicates (same city and country) are dropped.
 */
export function addressesOf(locations: string[]): Address[] {
  const parsed: Address[] = [];
  const rest: string[] = [];
  for (const label of locations) {
    const address = parseLocation(label);
    if (address) parsed.push(address);
    else rest.push(label);
  }
  const places = placesOf(rest);
  const cityPlaces = [...places.cities].map(getCity).filter((c) => c !== undefined);
  const code = (slug: string) => countryCode(slug) ?? slug;
  const covered = new Set([...parsed.map((a) => a.country), ...cityPlaces.map((c) => code(c.country))]);
  const all: Address[] = [
    ...parsed,
    ...cityPlaces.map((c) => ({ locality: c.name, country: code(c.country) })),
    ...[...places.countries].map(code).filter((c) => !covered.has(c)).map((country) => ({ country })),
  ];
  // a country alone adds nothing when a place in it is named ("Germany" next to "Berlin, Germany")
  const specific = new Set(all.filter((a) => a.locality || a.region).map((a) => a.country));
  const seen = new Set<string>();
  return all.filter((a) => {
    if (!a.locality && !a.region && specific.has(a.country)) return false;
    const key = `${(a.locality ?? a.region)?.toLowerCase()}|${a.country}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Google for Jobs markup: https://developers.google.com/search/docs/appearance/structured-data/job-posting */
export function jobPosting(job: Job, employer: { name: string; website?: string }, url: URL): Thing {
  const addresses = addressesOf(job.locations);
  const applicantCountries = [...new Set(addresses.map((a) => a.country))];
  const jobLocation = addresses.map((a) => ({
    "@type": "Place",
    address: {
      "@type": "PostalAddress",
      ...(a.locality && { addressLocality: a.locality }),
      ...(a.region && { addressRegion: a.region }),
      addressCountry: a.country,
    },
  }));

  return {
    "@type": "JobPosting",
    title: job.title,
    description: job.descriptionHtml,
    datePosted: job.postedAt ?? job.firstSeenAt,
    validThrough: validThrough(job),
    employmentType: employmentTypes[employmentTypeOf(job)],
    hiringOrganization: { "@type": "Organization", name: employer.name, ...(employer.website && { sameAs: employer.website }) },
    identifier: { "@type": "PropertyValue", name: employer.name, value: job.id },
    url: url.href,
    directApply: false,
    ...(job.department && { occupationalCategory: job.department }),
    ...(job.salary && { baseSalary: baseSalary(job.salary) }),
    ...(jobLocation.length > 0 && { jobLocation }),
    ...(job.remote && {
      jobLocationType: "TELECOMMUTE",
      ...(applicantCountries.length > 0 && {
        applicantLocationRequirements: applicantCountries.map((name) => ({ "@type": "Country", name })),
      }),
    }),
  };
}

/** A monthly report as a schema.org Report, dated by the snapshots it covers. */
export const report = (r: { title: string; description: string; url: URL; site: URL; lang: string; published: string; modified: string; about: string }): Thing => ({
  "@type": "Report",
  headline: r.title,
  name: r.title,
  description: r.description,
  url: r.url.href,
  inLanguage: r.lang,
  datePublished: r.published,
  dateModified: r.modified,
  about: r.about,
  isAccessibleForFree: true,
  author: { "@type": "Organization", name: "Workog", url: r.site.href },
  publisher: { "@type": "Organization", name: "Workog", url: r.site.href, logo: new URL("/icon-512.png", r.site).href },
});
