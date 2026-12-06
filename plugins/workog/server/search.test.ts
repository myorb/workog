import { describe, expect, test } from "bun:test";
import { parseQuery, readingsOf } from "./query.ts";
import { compile, count, FilterError, fold, type Row, search, searchClosest, sectionsFor, type Vocab } from "./search.ts";

const vocab: Vocab = {
  companies: [
    { slug: "stripe", name: "Stripe", section: "tech" },
    { slug: "arbeitnow", name: "Arbeitnow", section: "tech", board: true },
    { slug: "helios", name: "Helios", section: "medicine" },
  ],
  categories: [{ slug: "engineering", name: "Engineering" }, { slug: "other", name: "Other" }],
  countries: [{ slug: "germany", name: "Germany" }, { slug: "united-states", name: "United States" }],
  cities: [{ slug: "berlin", name: "Berlin", country: "germany" }, { slug: "munich", name: "Munich", country: "germany" }],
  technologies: [{ slug: "rust", name: "Rust" }, { slug: "python", name: "Python" }, { slug: "go", name: "Go (Golang)" }, { slug: "react-native", name: "React Native" }],
  employment: ["full-time", "part-time", "contract", "internship"],
  specialties: [{ slug: "cardiology", name: "Cardiology" }],
  levels: [{ slug: "senior", name: "Senior physician (Oberarzt)" }, { slug: "specialist", name: "Specialist (Facharzt)" }],
  medicineCountries: [{ slug: "germany", name: "Germany" }, { slug: "france", name: "France" }],
  states: [{ slug: "bavaria", name: "Bavaria" }, { slug: "hesse", name: "Hesse" }],
};

const tech = (slug: string, fields: Partial<Extract<Row, { section: "tech" }>> = {}): Row => ({
  section: "tech", slug, title: "Engineer", company: "stripe", locations: [], remote: false, firstSeen: "2026-11-05", employment: "full-time", ...fields,
});
const med = (slug: string, fields: Partial<Extract<Row, { section: "medicine" }>> = {}): Row => ({
  section: "medicine", slug, title: "Arzt", company: "helios", locations: [], remote: false, firstSeen: "2026-11-05", ...fields,
});

const rows: Row[] = [
  tech("old-rust", { title: "Backend Engineer (Rust)", technologies: ["rust"], countries: ["germany"], cities: ["berlin"], locations: ["Berlin, Germany"], firstSeen: "2026-10-01" }),
  tech("new-python", { title: "Data Engineer", technologies: ["python"], countries: ["united-states"], remote: true, firstSeen: "2026-11-09" }),
  tech("rust-lead", { title: "Rust Engineering Lead", company: "arbeitnow", employer: "Ferrous GmbH", technologies: ["rust"], countries: ["germany"], cities: ["munich", "berlin"], firstSeen: "2026-11-01" }),
  med("cardio-munich", { title: "Oberarzt Kardiologie", specialty: "cardiology", level: "senior", country: "germany", state: "bavaria", city: "München", locations: ["München, Bayern, Germany"] }),
  med("cardio-lyon", { title: "Cardiologue", specialty: "cardiology", country: "france", city: "Lyon", locations: ["Lyon, France"], firstSeen: "2026-11-08" }),
];

const find = (filters: Parameters<typeof compile>[0], now?: number) => {
  const c = compile(filters, vocab, now);
  return search(rows.filter((r) => c.sections.includes(r.section)), c).map((r) => r.slug);
};

describe("search", () => {
  test("filters by tags, newest first", () => {
    expect(find({ technology: "Rust" })).toEqual(["rust-lead", "old-rust"]);
    expect(find({ city: "berlin", technology: "rust" })).toEqual(["rust-lead", "old-rust"]);
    expect(find({ remote: true })).toEqual(["new-python"]);
  });

  test("a text query ranks title matches first and searches employers", () => {
    expect(find({ query: "rust engineer" })).toEqual(["rust-lead", "old-rust"]);
    expect(find({ query: "ferrous" })).toEqual(["rust-lead"]);
  });

  test("accents and case don't matter", () => {
    expect(fold("  Zürich  Oberärztin ")).toBe("zurich oberarztin");
    expect(find({ city: "munchen", section: "medicine" })).toEqual(["cardio-munich"]);
  });

  test("country covers both sections", () => {
    expect(find({ country: "Germany" })).toEqual(["cardio-munich", "rust-lead", "old-rust"]);
    expect(find({ country: "france" })).toEqual(["cardio-lyon"]);
  });

  test("medical filters pick the medicine section", () => {
    expect(find({ specialty: "cardiology" })).toEqual(["cardio-lyon", "cardio-munich"]);
    expect(find({ specialty: "cardiology", state: "Bavaria", level: "senior" })).toEqual(["cardio-munich"]);
  });

  test("posted_within_days counts from the day Workog first saw the job", () => {
    expect(find({ posted_within_days: 3 }, Date.parse("2026-11-10T12:00:00Z"))).toEqual(["new-python", "cardio-lyon"]);
  });

  test("location matches label text", () => {
    expect(find({ location: "bayern" })).toEqual(["cardio-munich"]);
  });

  test("an unknown value names the close ones", () => {
    expect(() => compile({ technology: "rustlang" }, vocab)).toThrow(/Did you mean: rust \(Rust\)/);
    expect(() => compile({ city: "Atlantis", section: "tech" }, vocab)).toThrow(FilterError);
  });

  test("sections: inferred, and conflicts refused", () => {
    expect(sectionsFor({}, vocab)).toEqual(["tech", "medicine"]);
    expect(sectionsFor({ company: "helios" }, vocab)).toEqual(["medicine"]);
    expect(() => sectionsFor({ specialty: "cardiology", technology: "rust" }, vocab)).toThrow(FilterError);
    expect(() => sectionsFor({ section: "tech", company: "helios" }, vocab)).toThrow(FilterError);
    expect(sectionsFor({ company: "stripe, helios" }, vocab)).toEqual(["tech", "medicine"]);
  });

  test("a filter takes several values and matches any of them", () => {
    expect(find({ technology: "rust, python" })).toEqual(["new-python", "rust-lead", "old-rust"]);
    expect(find({ technology: "Rust or Python", city: "Munich" })).toEqual(["rust-lead"]);
    expect(find({ city: "Lyon, München", section: "medicine" })).toEqual(["cardio-lyon", "cardio-munich"]);
    expect(find({ country: "france | united-states" })).toEqual(["new-python", "cardio-lyon"]);
    expect(find({ company: "stripe, helios", country: "germany" })).toEqual(["cardio-munich", "old-rust"]);
    expect(find({ location: "lyon; bayern" })).toEqual(["cardio-lyon", "cardio-munich"]);
    expect(find({ employer: "ferrous; helios" })).toEqual(["cardio-lyon", "cardio-munich", "rust-lead"]);
    expect(() => compile({ technology: "rust, cobol" }, vocab)).toThrow(/No technology "cobol"/);
  });

  test("places go by the names people use", () => {
    expect(find({ country: "Deutschland", section: "tech" })).toEqual(["rust-lead", "old-rust"]);
    // Munich for the tech rows, München for the medical ones
    expect(find({ city: "München" })).toEqual(["cardio-munich", "rust-lead"]);
    expect(find({ city: "munich" })).toEqual(["cardio-munich", "rust-lead"]);
    expect(find({ state: "Bayern, Hessen" })).toEqual(["cardio-munich"]);
  });
});

describe("text query", () => {
  test("\"or\" joins alternatives and filler words are dropped", () => {
    expect(find({ query: "rust or data engineer" })).toEqual(["new-python", "rust-lead", "old-rust"]);
    expect(find({ query: "Jobs for a Data Engineer" })).toEqual(["new-python"]);
    expect(find({ query: "jobs" })).toHaveLength(rows.length);
  });

  test("spellings and synonyms of a word count as the word", () => {
    expect(find({ query: "back-end developer" })).toEqual(["old-rust"]);
    expect(find({ query: "back end engineers" })).toEqual(["old-rust"]);
    const variants = [tech("a", { title: "Sr. Front End Developer" }), tech("b", { title: "Senior Frontend Engineer" }), tech("c", { title: "Front-end Programmer, Israel" })];
    const c = compile({ query: "senior frontend developer" }, vocab);
    expect(search(variants, c).map((r) => r.slug)).toEqual(["a", "b"]);
  });

  test("a short word has to stand alone", () => {
    const some = [tech("ai", { title: "AI Engineer" }), tech("maintenance", { title: "Maintenance Engineer" })];
    expect(search(some, compile({ query: "ai engineer" }, vocab)).map((r) => r.slug)).toEqual(["ai"]);
  });

  test("a word that names a tag finds the jobs tagged with it", () => {
    // no title says "python"; "Kardiologe" and "Cardiologue" are the cardiology specialty
    expect(find({ query: "python" })).toEqual(["new-python"]);
    expect(find({ query: "Kardiologe" })).toEqual(["cardio-lyon", "cardio-munich"]);
    expect(find({ query: "cardiology germany" })).toEqual(["cardio-munich"]);
    expect(find({ query: "rust munich" })).toEqual(["rust-lead"]);
    expect(find({ query: "remote engineer" })).toEqual(["new-python"]);
    expect(readingsOf(compile({ query: "Kardiologe in München" }, vocab).parts)).toEqual(['"kardiologe" as specialty Cardiology', '"munchen" as city Munich']);
  });

  test("a short tag name means the tag, and names of several words stay whole", () => {
    const some = [tech("go", { title: "Backend Engineer", technologies: ["go"] }), tech("google", { title: "Engineer, Google Cloud" }), tech("rn", { title: "Mobile Engineer", technologies: ["react-native"] })];
    expect(search(some, compile({ query: "go engineer" }, vocab)).map((r) => r.slug)).toEqual(["go"]);
    expect(search(some, compile({ query: "golang" }, vocab)).map((r) => r.slug)).toEqual(["go"]);
    expect(search(some, compile({ query: "react native" }, vocab)).map((r) => r.slug)).toEqual(["rn"]);
    // a technology's name is a word of its own in the title, or the job's tag
    const trust = [tech("trustee", { title: "Trustee Operations Specialist" }), tech("rust", { title: "Rust Engineer" })];
    expect(search(trust, compile({ query: "rust" }, vocab)).map((r) => r.slug)).toEqual(["rust"]);
  });

  test("career levels are read only in a search about doctors", () => {
    const level = (query: string, sections: ("tech" | "medicine")[]) => parseQuery(query, vocab, sections).flatMap((p) => p.atoms.flatMap((a) => a.tags.map((t) => t.kind)));
    expect(level("security specialist", ["tech", "medicine"])).toEqual([]);
    expect(level("specialist", ["medicine"])).toEqual(["level"]);
    expect(level("Facharzt Kardiologie", ["tech", "medicine"])).toEqual(["level", "specialty"]);
    expect(find({ query: "senior physician cardiology" })).toEqual(["cardio-munich"]);
  });

  test("when nothing matches in full, the closest jobs come back with what was missing", () => {
    const closest = (query: string) => {
      const c = compile({ query }, vocab);
      const found = searchClosest(rows, c);
      return { slugs: found.rows.map((r) => r.slug), closest: found.closest };
    };
    expect(closest("rust engineer")).toEqual({ slugs: ["rust-lead", "old-rust"], closest: undefined });
    expect(closest("staff rust engineer in lisbon")).toEqual({ slugs: ["rust-lead", "old-rust"], closest: { matched: 2, of: 4, missing: ["staff", "lisbon"] } });
    expect(closest("cobol")).toEqual({ slugs: [], closest: undefined });
    expect(closest("cobol fortran")).toEqual({ slugs: [], closest: undefined });
  });
});

test("count lists values most first and counts jobs without one", () => {
  expect(count(rows, "city", vocab)).toEqual({ counts: [["berlin", 2], ["Lyon", 1], ["München", 1], ["munich", 1]], unset: 1 });
  expect(count(rows, "employer", vocab).counts).toEqual([["Helios", 2], ["Stripe", 2], ["Ferrous GmbH", 1]]);
});
