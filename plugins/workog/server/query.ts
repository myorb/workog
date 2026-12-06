/**
 * Reads a free-text job query the way a person means it. "senior frontend
 * developer or engineer" is not five words that must all be in the title: "or"
 * joins alternatives, "frontend" is also spelled "front-end", "Kardiologe" names
 * the cardiology specialty and "Berlin" the city. The query becomes parts that
 * must all match, each a list of alternatives, each alternative its words in
 * the job's text or a tag the job carries.
 */
import { levelOf, specialtyOf } from "../../../src/lib/medicine-rules.ts";
import type { Section, Term } from "../../../src/lib/job-index.ts";
import type { Row, Vocab } from "./search.ts";

/** Lower case, no accents, single spaces: "Zürich " → "zurich" */
export const fold = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

export const slugOf = (text: string) => fold(text).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Other names people use for a place, by the slug Workog files it under; all folded */
export const CITY_ALIASES: Record<string, string[]> = {
  munich: ["munchen", "muenchen"],
  zurich: ["zuerich"],
  "new-york": ["nyc", "new york city"],
  "san-francisco": ["sf"],
  brussels: ["bruxelles", "brussel"],
  copenhagen: ["kobenhavn"],
  warsaw: ["warszawa"],
  lisbon: ["lisboa"],
  milan: ["milano", "mailand"],
  bucharest: ["bucuresti"],
};
export const COUNTRY_ALIASES: Record<string, string[]> = {
  "united-states": ["usa", "us", "u.s.", "america"],
  "united-kingdom": ["uk", "u.k.", "great britain", "britain"],
  germany: ["deutschland"],
  switzerland: ["schweiz", "suisse"],
  austria: ["osterreich"],
  france: ["frankreich"],
  netherlands: ["holland", "niederlande"],
  spain: ["espana", "spanien"],
  italy: ["italia", "italien"],
  sweden: ["sverige", "schweden"],
};
/** The German names of the states, which location labels and German speakers use */
export const STATE_ALIASES: Record<string, string[]> = {
  bavaria: ["bayern"],
  hesse: ["hessen"],
  "lower-saxony": ["niedersachsen"],
  "north-rhine-westphalia": ["nordrhein-westfalen", "nrw"],
  "rhineland-palatinate": ["rheinland-pfalz"],
  saxony: ["sachsen"],
  "saxony-anhalt": ["sachsen-anhalt"],
  thuringia: ["thuringen"],
};
const TECHNOLOGY_ALIASES: Record<string, string[]> = {
  javascript: ["js"],
  typescript: ["ts"],
  react: ["reactjs", "react.js"],
  vue: ["vue", "vuejs"],
  nodejs: ["node"],
  go: ["golang"],
  csharp: ["c#", ".net", "dotnet"],
  kubernetes: ["k8s"],
  "machine-learning": ["ml"],
};

/** Spellings of one word: a job has the word when it has any of them */
const SYNONYMS = [
  ["frontend", "front-end", "front end"],
  ["backend", "back-end", "back end"],
  ["fullstack", "full-stack", "full stack"],
  ["devops", "dev-ops", "dev ops"],
  ["developer", "engineer", "entwickler", "programmer"],
  ["senior", "sr"],
  ["junior", "jr"],
  ["doctor", "physician", "arzt", "medecin", "lakare", "medico"],
];
const synonyms = new Map(SYNONYMS.flatMap((group) => group.map((word) => [word, group] as const)));

const OR = new Set(["or", "oder", "ou"]);
/** Words that say nothing about the job, and the letters of "(m/w/d)" */
const NOISE = new Set(
  "and und & in at for fur of the a an with mit near job jobs role roles position positions vacancy vacancies opening openings stelle stellen stellenangebot stellenangebote m w d f x".split(" "),
);
const REMOTE = new Set(["remote", "remotely", "homeoffice", "home-office", "home office", "wfh"]);

type Needle = string | RegExp;

export interface Tag {
  kind: "technology" | "specialty" | "level" | "country" | "city" | "remote";
  /** e.g. "specialty Cardiology", for telling the reader how the word was read */
  label: string;
  test(row: Row): boolean;
}

/** One alternative: the job has all its words in its text, or one of its tags */
export interface Atom {
  /** as typed, folded */
  phrase: string;
  /** per word, its spellings; empty when only the tags count */
  needles: Needle[][];
  tags: Tag[];
}

/** One part of the query: any of its alternatives */
export interface Part {
  atoms: Atom[];
  label: string;
}

const standing = (word: string): Needle => new RegExp(`(?<![\\p{L}\\p{N}])${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "u");

/** A word of three letters or fewer has to stand alone: "ai" is not in "maintenance", nor "sr" in "Israel" */
const needle = (word: string): Needle => (word.length > 3 ? word : standing(word));

const has = (text: string, n: Needle) => (typeof n === "string" ? text.includes(n) : n.test(text));

/** "engineers" also finds "engineer": the text is searched for the word without its plural s */
const singular = (word: string) => (word.length > 4 && word.endsWith("s") && !word.endsWith("ss") ? word.slice(0, -1) : word);

const needlesFor = (word: string): Needle[] => (synonyms.get(word) ?? synonyms.get(singular(word)) ?? [singular(word)]).map(needle);

export const atomInText = (atom: Atom, text: string) => atom.needles.length > 0 && atom.needles.every((spellings) => spellings.some((n) => has(text, n)));
export const atomMatches = (atom: Atom, row: Row, text: string) => atomInText(atom, text) || atom.tags.some((t) => t.test(row));
export const partMatches = (part: Part, row: Row, text: string) => part.atoms.some((a) => atomMatches(a, row, text));

/** Every name a term goes by: its slug, its name, and the pieces of a name like "Go (Golang)" or "C# / .NET" */
function namesOf(term: Term, aliases: string[] = [], withSlug = true): string[] {
  const name = fold(term.name);
  const pieces = name.split(/[()/]/).map((p) => p.trim());
  return [...new Set([...(withSlug ? [term.slug, term.slug.replace(/-/g, " ")] : []), name, ...pieces, ...aliases])].filter(Boolean);
}

const cityNames = (city: Term) => new Set([city.slug, slugOf(city.name), ...(CITY_ALIASES[city.slug] ?? []).map(slugOf)]);

const lookups = new WeakMap<Vocab, Map<string, Tag[]>>();

/** What each known name stands for, e.g. "golang" → the Go technology */
function lookupOf(vocab: Vocab): Map<string, Tag[]> {
  let map = lookups.get(vocab);
  if (map) return map;
  map = new Map();
  const add = (names: string[], tag: Tag) => {
    for (const name of names) map!.set(name, [...(map!.get(name) ?? []), tag]);
  };
  for (const t of vocab.technologies) {
    add(namesOf(t, TECHNOLOGY_ALIASES[t.slug]), { kind: "technology", label: `technology ${t.name}`, test: (r) => r.section === "tech" && (r.technologies?.includes(t.slug) ?? false) });
  }
  for (const s of vocab.specialties) add(namesOf(s), specialtyTag(s));
  // a level's slug ("senior", "specialist") is an everyday word, so only its names count
  for (const l of vocab.levels) add(namesOf(l, [], false), levelTag(l));
  const countries = [...vocab.countries, ...vocab.medicineCountries.filter((m) => !vocab.countries.some((c) => c.slug === m.slug))];
  for (const c of countries) {
    add(namesOf(c, COUNTRY_ALIASES[c.slug]), { kind: "country", label: `country ${c.name}`, test: (r) => (r.section === "tech" ? (r.countries?.includes(c.slug) ?? false) : r.country === c.slug) });
  }
  for (const c of vocab.cities) {
    const names = cityNames(c);
    add(namesOf(c, CITY_ALIASES[c.slug]), {
      kind: "city",
      label: `city ${c.name}`,
      test: (r) => (r.section === "tech" ? (r.cities?.includes(c.slug) ?? false) : r.city !== undefined && names.has(slugOf(r.city))),
    });
  }
  for (const word of REMOTE) add([word], { kind: "remote", label: "remote jobs", test: (r) => r.remote });
  lookups.set(vocab, map);
  return map;
}

const specialtyTag = (s: Term): Tag => ({ kind: "specialty", label: `specialty ${s.name}`, test: (r) => r.section === "medicine" && r.specialty === s.slug });
const levelTag = (l: Term): Tag => ({ kind: "level", label: `level ${l.name}`, test: (r) => r.section === "medicine" && r.level === l.slug });

/** The specialty or level a word names in any of the languages the pipeline reads, e.g. "Kardiologe", "Hausärztin", "överläkare" */
function medicalTags(phrase: string, vocab: Vocab): Tag[] {
  const specialty = vocab.specialties.find((s) => s.slug === specialtyOf(phrase));
  const level = vocab.levels.find((l) => l.slug === levelOf(phrase));
  return [...(specialty ? [specialtyTag(specialty)] : []), ...(level ? [levelTag(level)] : [])];
}

const unique = (tags: Tag[]) => tags.filter((t, i) => tags.findIndex((o) => o.label === t.label) === i);

/** The words of a query, with "or" kept as a marker: "Senior (Rust|Go) jobs" → senior, rust, or, go */
function wordsOf(query: string): string[] {
  return fold(query)
    .replace(/\|/g, " or ")
    .split(/[\s,;/]+/)
    .map((w) => w.replace(/^["'“”„«(\[]+|["'“”»)\],.:!?]+$/g, ""))
    .filter((w) => w && (OR.has(w) || !NOISE.has(w)));
}

/**
 * The parts of a query. Career levels are read only where the search is about doctors
 * (`sections` is medicine alone, or a specialty is named): elsewhere "consultant" and
 * "specialist" are ordinary job-title words.
 */
export function parseQuery(query: string, vocab: Vocab, sections: Section[]): Part[] {
  const lookup = lookupOf(vocab);
  // runs of words between "or"s; names of several words are found inside a run
  const runs: string[][] = [[]];
  for (const w of wordsOf(query)) {
    if (OR.has(w)) runs.push([]);
    else runs.at(-1)!.push(w);
  }

  const atomRuns = runs.map((words) => {
    const atoms: (Atom | undefined)[] = new Array(words.length).fill(undefined);
    const taken: boolean[] = new Array(words.length).fill(false);
    const claim = (at: number, n: number, atom: Atom) => {
      atoms[at] = atom;
      for (let k = at; k < at + n; k++) taken[k] = true;
    };
    // known names first, longest first: "react native" is not React plus a word, nor "new york" two words
    for (const n of [3, 2]) {
      for (let i = 0; i + n <= words.length; i++) {
        if (taken.slice(i, i + n).some(Boolean)) continue;
        const phrase = words.slice(i, i + n).join(" ");
        const tags = lookup.get(phrase);
        const spellings = n === 2 ? synonyms.get(words[i]! + words[i + 1]!) : undefined;
        if (tags) claim(i, n, { phrase, needles: words.slice(i, i + n).map(needlesFor), tags });
        else if (spellings) claim(i, n, { phrase, needles: [spellings.map(needle)], tags: [] });
      }
    }
    for (let i = 0; i < words.length; i++) {
      if (taken[i]) continue;
      const word = words[i]!;
      const tags = unique([...(lookup.get(word) ?? lookup.get(singular(word)) ?? []), ...medicalTags(word, vocab)]);
      claim(i, 1, { phrase: word, needles: [needlesFor(word)], tags });
    }
    // two plain words that together name a specialty: "innere medizin", "public health"
    for (let i = 0; i + 1 < words.length; i++) {
      const [a, b] = [atoms[i], atoms[i + 1]];
      if (!a || !b || a.tags.length || b.tags.length || a.needles.length !== 1 || b.needles.length !== 1) continue;
      const tags = medicalTags(`${a.phrase} ${b.phrase}`, vocab).filter((t) => t.kind === "specialty");
      if (!tags.length) continue;
      atoms[i] = { phrase: `${a.phrase} ${b.phrase}`, needles: [...a.needles, ...b.needles], tags };
      atoms[i + 1] = undefined;
    }
    return atoms.filter((a): a is Atom => a !== undefined);
  });

  const all = atomRuns.flat();
  const medical = (sections.length === 1 && sections[0] === "medicine") || all.some((a) => a.tags.some((t) => t.kind === "specialty"));
  for (const atom of all) {
    if (!medical) atom.tags = atom.tags.filter((t) => t.kind !== "level");
    // a short name that Workog has a tag for means the tag: "go" is the language, not part of "Google"; "us" the country
    if (atom.tags.length && atom.phrase.length <= 3) atom.needles = [];
    // and a technology's name has to stand alone in the text: "rust" is not in "Trustee", nor "java" in "JavaScript"
    else if (atom.tags.some((t) => t.kind === "technology")) atom.needles = atom.phrase.split(" ").map((w) => [standing(w)]);
  }

  // an "or" joins the word before it and the word after it; the rest of each run stands alone
  const parts: Part[] = [];
  atomRuns.forEach((atoms, r) => {
    atoms.forEach((atom, i) => {
      const joins = r > 0 && i === 0 && parts.length > 0;
      if (joins) parts.at(-1)!.atoms.push(atom);
      else parts.push({ atoms: [atom], label: "" });
    });
  });
  for (const part of parts) part.label = part.atoms.map((a) => a.phrase).join(" or ");
  return parts;
}

/** How the query's words were read as tags, for the reader: `"kardiologe" as specialty Cardiology` */
export function readingsOf(parts: Part[]): string[] {
  return parts.flatMap((p) => p.atoms.filter((a) => a.tags.length).map((a) => `"${a.phrase}" as ${a.tags.map((t) => t.label).join(" or ")}`));
}
