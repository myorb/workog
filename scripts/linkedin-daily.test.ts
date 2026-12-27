import { expect, test } from "bun:test";
import { addDays } from "../src/lib/analytics.ts";
import type { Job, Snapshot } from "../src/lib/schema.ts";
import { chartSvg } from "./linkedin-chart.ts";
import { comparableEmployers, draftPost, levelOf, templateKey, TEMPLATES, weekBefore } from "./linkedin-daily.ts";

const companies = [
  { key: "a", name: "Acme" },
  { key: "b", name: "Bolt" },
  { key: "jobs", name: "Job Board", board: true },
];
const END = "2026-10-18";

const snap = (date: string, counts: Record<string, number>): Snapshot => ({
  date,
  open: Object.values(counts).reduce((x, y) => x + y, 0),
  remote: 10,
  companies: counts,
  categories: {},
  countries: {},
  cities: {},
  technologies: {},
  employment: {},
});
/** Eight days, the last one with these counts */
const week = (last: Record<string, number>, before: Record<string, number> = { a: 100, b: 50, jobs: 900 }) =>
  Array.from({ length: 8 }, (_, i) => snap(addDays(END, i - 7), i === 7 ? last : before));

let id = 0;
const job = (extra: Partial<Job> = {}): Job => ({
  id: `greenhouse:${++id}`,
  slug: `job-${id}`,
  company: "a",
  title: "Senior Engineer",
  locations: [],
  remote: false,
  descriptionHtml: "",
  applyUrl: "https://example.com/job",
  postedAt: "2026-10-01T00:00:00.000Z",
  firstSeenAt: "2026-10-01T00:00:00.000Z",
  source: "greenhouse",
  lastSeenAt: "2026-10-18T05:00:00.000Z",
  ...extra,
});
const times = (count: number, extra: Partial<Job>) => Array.from({ length: count }, () => job(extra));

test("counts direct employers' jobs that were open that day, and nothing else", () => {
  const jobs = [
    ...times(8, {}),
    ...times(2, { title: "Junior Engineer" }),
    ...times(5, { company: "jobs" }),
    ...times(5, { company: "b" }),
    job({ firstSeenAt: "2026-10-19T05:00:00.000Z" }),
    job({ closedAt: "2026-10-17T05:00:00.000Z" }),
  ];
  const { text, notes } = draftPost(week({ a: 10, b: 5 }), jobs, END, companies, new Set(["b"]), { story: "juniors", template: 1 });
  expect(text).toStartWith("For every junior job in tech, there are 4 senior ones.");
  expect(text).toContain("10 open jobs on the careers sites of 1 tech companies");
  expect(notes.join()).toContain("Not counted: Bolt");
});

test("movers leave the job boards out", () => {
  const { text } = draftPost(week({ a: 110, b: 45, jobs: 100 }), times(3, {}), END, companies, new Set(), { story: "movers", template: 1 });
  expect(text).toStartWith("Tech companies added 3.3% more job listings this week. 1 of them went the other way.");
  expect(text).toContain("• Acme: +10 (+10%)");
  expect(text).toContain("• Bolt: −5 (−10%)");
  expect(text).not.toContain("Job Board");
});

test("leaves out failing sources, one-day jumps and new employers", () => {
  const all = week({ a: 100, b: 400, c: 5 });
  const { moves, left } = comparableEmployers(all, all[0]!, all.at(-1)!, [...companies, { key: "c", name: "Corp" }], new Set(["a"]));
  expect(moves).toEqual([]);
  expect(left.map((x) => x.label)).toEqual(["Acme", "Bolt", "Corp"]);
});

test("a story whose claim doesn't hold steps aside, and fails when asked for by name", () => {
  const jobs = [...times(9, {}), ...times(1, { title: "Junior Engineer" })];
  const all = [snap(END, { a: 10 })];
  // no week to compare with
  expect(() => draftPost(all, jobs, END, companies, new Set(), { story: "movers" })).toThrow(/doesn't hold/);
  const { story, notes } = draftPost(all, jobs, END, companies, new Set());
  expect(story).not.toBe("movers");
  expect(notes[0]).toContain(`Story: ${story}`);
});

test("refuses to write about a day without a snapshot", () => {
  expect(() => draftPost(week({ a: 1 }), [job()], "2026-10-19", companies, new Set())).toThrow(/no snapshot for 2026-10-19/);
});

test("a missing day falls back a few days, not further", () => {
  expect(weekBefore([snap("2026-10-09", {})], END)?.date).toBe("2026-10-09");
  expect(weekBefore([snap("2026-10-07", {})], END)).toBeUndefined();
});

/** A market where juniors and fresh hold every day, and movers */
const steady = () => ({ all: week({ a: 100, b: 50 }), jobs: [...times(90, {}), ...times(10, { title: "Junior Engineer" })] });

test("a story rests for a week after it was told", () => {
  const { all, jobs } = steady();
  const first = draftPost(all, jobs, END, companies, new Set());
  const used = new Map([[templateKey(first.story, first.template), addDays(END, -2)]]);
  expect(draftPost(all, jobs, END, companies, new Set(), { used }).story).not.toBe(first.story);
  expect(draftPost(all, jobs, END, companies, new Set(), { story: first.story, template: 2 }).template).toBe(2);
});

test("every template gets its turn before one comes back", () => {
  const { all, jobs } = steady();
  const used = new Map<string, string>();
  const seen = Array.from({ length: TEMPLATES }, (_, i) => {
    const { template } = draftPost(all, jobs, END, companies, new Set(), { story: "juniors", used });
    used.set(templateKey("juniors", template), addDays(END, i - 30));
    return template;
  });
  expect(new Set(seen).size).toBe(TEMPLATES);
});

test("says how the number moved, unless the older jobs are gone", () => {
  const jobs = [...times(90, {}), ...times(10, { title: "Junior Engineer" }), ...times(5, { title: "Junior Engineer", closedAt: `${addDays(END, -3)}T05:00:00.000Z` })];
  const all = week({ a: 100, b: 50 }, { a: 105, b: 50 });
  const draft = (oldest?: string) => draftPost(all, jobs, END, companies, new Set(), { story: "juniors", oldest }).text;
  expect(draft()).toContain("A week ago, there were 6 senior jobs for every junior one.\n\n");
  expect(draft(END)).not.toContain("A week ago");
});

test("reads the level from a title", () => {
  expect(levelOf("Software Engineering Intern")).toBe("intern");
  expect(levelOf("Internal Tools Engineer")).toBeUndefined();
  expect(levelOf("Sr. Staff Engineer")).toBe("staff");
  expect(levelOf("Software Engineer, New Grad")).toBe("junior");
  expect(levelOf("Senior Designer")).toBe("senior");
});

test("a chart draws drops, gains and escaped labels", () => {
  const svg = chartSvg({ title: "A & B", subtitle: "s", rows: [{ label: "R&D", value: -5, text: "−5" }, { label: "x", value: 0, text: "0" }] });
  expect(svg).toContain("R&amp;D");
  expect(svg).not.toMatch(/undefined|NaN|Infinity/);
});
