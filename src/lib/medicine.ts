/**
 * The medical-jobs taxonomy: specialties, career levels and the German states
 * the /medicine pages browse by. Sources tag their jobs with these slugs; names
 * live in the message files under `medicine`.
 */
import type { Job } from "./schema.ts";
import { slugify } from "./normalize.ts";
import { postalRuns } from "./postal-states.ts";
import type { Country } from "./places.ts";
import { countryName } from "./i18n.ts";
import type { Lang } from "./locale.ts";
import { levels, specialties, type Level, type Specialty } from "./medicine-rules.ts";

/** Category of every medical job; tech pages leave these jobs out */
export const MEDICINE = "medicine";

export const isMedicine = (job: Pick<Job, "category">) => job.category === MEDICINE;

/**
 * Whether a German job title or occupation names a doctor's post. Hospital
 * sites and the Arbeitsagentur also list dentists, medical assistants and
 * secretaries under "Arzt", so those are left out.
 */
export const isDoctorTitle = (text: string) =>
  /arzt|ärzt/i.test(text) && !/zahn|helfer|sekret|fachangestellt|physician assistant|arztassistent|schreib|mfa\b/i.test(text);

export { levelOf, levels, specialties, specialtyOf, type Level, type Specialty } from "./medicine-rules.ts";

export const isSpecialty = (slug: string): slug is Specialty => (specialties as readonly string[]).includes(slug);
export const isLevel = (slug: string): slug is Level => (levels as readonly string[]).includes(slug);

export interface State {
  slug: string;
  /** the German name, which location labels use */
  name: string;
  en: string;
  /** the Bundesagentur für Arbeit's code for it */
  code: string;
}

export const states: State[] = [
  { slug: "baden-wuerttemberg", name: "Baden-Württemberg", en: "Baden-Württemberg", code: "BADEN_WUERTTEMBERG" },
  { slug: "bavaria", name: "Bayern", en: "Bavaria", code: "BAYERN" },
  { slug: "berlin", name: "Berlin", en: "Berlin", code: "BERLIN" },
  { slug: "brandenburg", name: "Brandenburg", en: "Brandenburg", code: "BRANDENBURG" },
  { slug: "bremen", name: "Bremen", en: "Bremen", code: "BREMEN" },
  { slug: "hamburg", name: "Hamburg", en: "Hamburg", code: "HAMBURG" },
  { slug: "hesse", name: "Hessen", en: "Hesse", code: "HESSEN" },
  { slug: "mecklenburg-vorpommern", name: "Mecklenburg-Vorpommern", en: "Mecklenburg-Western Pomerania", code: "MECKLENBURG_VORPOMMERN" },
  { slug: "lower-saxony", name: "Niedersachsen", en: "Lower Saxony", code: "NIEDERSACHSEN" },
  { slug: "north-rhine-westphalia", name: "Nordrhein-Westfalen", en: "North Rhine-Westphalia", code: "NORDRHEIN_WESTFALEN" },
  { slug: "rhineland-palatinate", name: "Rheinland-Pfalz", en: "Rhineland-Palatinate", code: "RHEINLAND_PFALZ" },
  { slug: "saarland", name: "Saarland", en: "Saarland", code: "SAARLAND" },
  { slug: "saxony", name: "Sachsen", en: "Saxony", code: "SACHSEN" },
  { slug: "saxony-anhalt", name: "Sachsen-Anhalt", en: "Saxony-Anhalt", code: "SACHSEN_ANHALT" },
  { slug: "schleswig-holstein", name: "Schleswig-Holstein", en: "Schleswig-Holstein", code: "SCHLESWIG_HOLSTEIN" },
  { slug: "thuringia", name: "Thüringen", en: "Thuringia", code: "THUERINGEN" },
];

const stateByName = new Map(states.map((s) => [s.name, s]));
const stateByCode = new Map(states.map((s) => [s.code, s]));
const stateBySlug = new Map(states.map((s) => [s.slug, s]));

export const getState = (slug: string) => stateBySlug.get(slug);
export const stateForCode = (code: string | undefined) => (code ? stateByCode.get(code) : undefined);
/** The state by its German name ("Nordrhein-Westfalen"), as hospital sites write it */
export const stateForName = (name: string | undefined) => (name ? stateByName.get(name.trim()) : undefined);

/** The state a five-digit German postal code is in, from the OpenPLZ table in postal-states.ts. */
export function stateForPostalCode(code: string | undefined): State | undefined {
  if (!code || !/^\d{5}$/.test(code.trim())) return undefined;
  const n = Number(code);
  let lo = 0;
  let hi = postalRuns.length - 1;
  let found = -1;
  // the last run starting at or before the code
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (postalRuns[mid]![0] <= n) {
      found = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return found < 0 ? undefined : states[postalRuns[found]![1]];
}
/** English name, except on German pages */
export const stateName = (state: State, lang: string) => (lang === "de" ? state.name : state.en);

/** "City, State, Germany", the label medicine sources write for a German workplace */
export const germanLocation = (city: string, state: State | undefined) => [city, state?.name, "Germany"].filter(Boolean).join(", ");

export const GERMANY = "germany";

/**
 * Countries the medicine sources post from, by the English name ending their
 * location labels ("Lyon, France"). Germany is browsed by state below it; every
 * other country is browsed by city directly.
 */
export const medicineCountries: Country[] = [
  "Austria", "Belgium", "Bulgaria", "Croatia", "Cyprus", "Czechia", "Denmark", "Estonia", "Finland", "France", "Germany",
  "Greece", "Hungary", "Iceland", "Ireland", "Italy", "Latvia", "Liechtenstein", "Lithuania", "Luxembourg", "Malta",
  "Netherlands", "Norway", "Poland", "Portugal", "Romania", "Slovakia", "Slovenia", "Spain", "Sweden", "Switzerland",
  "United Kingdom",
].map((name) => ({ slug: slugify(name), name, pattern: new RegExp(`\\b${name}$`) }));

const countryByName = new Map(medicineCountries.map((c) => [c.name, c]));
const countryBySlug = new Map(medicineCountries.map((c) => [c.slug, c]));

export const getMedicineCountry = (slug: string) => countryBySlug.get(slug);

/**
 * A place with its own location page: a German state or a country other than
 * Germany. Cities sit below one ("/medicine/locations/bavaria/munich",
 * "/medicine/locations/france/lyon"); state and country slugs don't overlap.
 */
export type Area = { kind: "state"; slug: string; state: State } | { kind: "country"; slug: string; country: Country };

export function getArea(slug: string): Area | undefined {
  const state = stateBySlug.get(slug);
  if (state) return { kind: "state", slug, state };
  const country = countryBySlug.get(slug);
  return country ? { kind: "country", slug, country } : undefined;
}

export const areaName = (area: Area, lang: Lang) => (area.kind === "state" ? stateName(area.state, lang) : countryName(area.country, lang));

/** The jobs filter of an area's pages */
export const areaFilter = (area: Area) => (area.kind === "state" ? { state: area.slug } : { country: area.slug });

export interface MedicinePlace {
  /** slug of the country */
  country?: string;
  /** slug of the German state */
  state?: string;
  /** the state, or the country outside Germany: what the city's page sits below */
  area?: string;
  /** slug and display name of the city */
  city?: { slug: string; name: string };
}

/**
 * The country, state and city of a job's first location in a known country.
 * Labels are "City, Country", or "City, State, Germany" (some sources add a
 * region: "Essen, Ruhr, Nordrhein-Westfalen, Germany").
 */
export function medicinePlaceOf(job: Pick<Job, "locations">): MedicinePlace {
  for (const label of job.locations) {
    const parts = label.split(", ");
    const country = countryByName.get(parts.at(-1)!);
    if (!country) continue;
    const name = parts.length > 1 ? parts[0]! : undefined;
    if (country.slug !== GERMANY) return { country: country.slug, area: country.slug, ...(name && { city: { slug: slugify(name), name } }) };
    const state = parts.length > 2 ? stateByName.get(parts.at(-2)!) : undefined;
    if (!state) return { country: GERMANY };
    return { country: GERMANY, state: state.slug, area: state.slug, city: { slug: slugify(name!), name: name! } };
  }
  return {};
}

/** Cities get their own page from this many open jobs; smaller towns are browsed by state */
export const MIN_CITY_JOBS = 10;

export const medicineUrl = "/medicine";
export const specialtiesUrl = "/medicine/specialties";
/** A specialty's page, in a state or country (`area`), or in one of its cities */
export const specialtyUrl = (specialty: string, area?: string, city?: string) => ["/medicine/specialties", specialty, area, city].filter(Boolean).join("/");
/** A career level's page, optionally narrowed to a specialty, a state or country (`area`), and one of its cities */
export const levelUrl = (level: string, specialty?: string, area?: string, city?: string) => ["/medicine/levels", level, specialty, area, city].filter(Boolean).join("/");
export const medicineLocationsUrl = "/medicine/locations";
export const medicineLocationUrl = (state: string, city?: string) => ["/medicine/locations", state, city].filter(Boolean).join("/");
