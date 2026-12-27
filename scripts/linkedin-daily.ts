/**
 * Drafts a LinkedIn post from one day's open tech jobs, with a chart, for a
 * person to check and post; nothing is sent to LinkedIn. With --buffer it is
 * also saved as a draft in Buffer (scripts/linkedin-buffer.ts), given BUFFER_API_KEY.
 *
 *   bun scripts/linkedin-daily.ts [YYYY-MM-DD] [--story=juniors]
 *
 * Without a date it takes yesterday (UTC). There are 14 stories, one a day
 * over two weeks. Each opens with a claim computed from that day's jobs; when
 * the claim doesn't hold that day, the story steps aside for the next one, so
 * a post never says something the numbers don't.
 *
 * Only direct employers count. The job boards (Arbeitnow, We Work Remotely...)
 * swing by hundreds of jobs a day and repeat other companies' jobs.
 *
 * Writes marketing/linkedin/daily/<date>.md, or to the file in --out=, with
 * the chart in a .png beside it. In GitHub Actions it also adds the draft to
 * the run's page, where the chart is under Artifacts.
 */
import { appendFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { addDays, openOn } from "../src/lib/analytics.ts";
import { formatShortDate } from "../src/lib/format.ts";
import { readAllJobs } from "../src/lib/job-files.ts";
import { getCompanies, getSnapshots } from "../src/lib/jobs.ts";
import { formatNumber } from "../src/lib/locale.ts";
import { isMedicine } from "../src/lib/medicine.ts";
import { getCity, getCountry, placesOf } from "../src/lib/places.ts";
import { type CompanyConfig, type Job, type Run, RunSchema, type Snapshot } from "../src/lib/schema.ts";
import { renderPng } from "../src/lib/share-image.ts";
import { getTechnology, technologiesOf } from "../src/lib/technologies.ts";
import { daysBetween, roundPct } from "../src/lib/trend.ts";
import { listArg } from "./args.ts";
import { saveDraft } from "./linkedin-buffer.ts";
import { type Chart, type ChartRow, chartSvg } from "./linkedin-chart.ts";

const SITE = process.env.SITE_URL ?? "https://workog.com";

/** In the order they run; neighbours differ in subject */
export const STORIES = ["juniors", "giant", "pay", "remote", "titles", "movers", "ai", "cities", "age", "sales", "skills", "interns", "fresh", "countries"] as const;
export type Story = (typeof STORIES)[number];

/** The day the first story ran */
const FIRST_DAY = "2026-12-27";
export function storyFor(date: string): Story {
  const n = STORIES.length;
  return STORIES[((daysBetween(FIRST_DAY, date) % n) + n) % n]!;
}

/** A one-day move this large in one company is more likely a fetch problem than hiring */
const JUMP_PCT = 25;
const JUMP_MIN = 20;
/** How many days further back than a week the comparison may reach when a day is missing */
const BASE_SLACK = 3;
/** Closed jobs leave data/jobs after 14 days, so older days can't be recounted */
const MAX_AGE_DAYS = 13;
/** Rates of companies with fewer jobs than this swing too easily */
const RATE_MIN_JOBS = 100;
/** Fewer salaries than this say little about a company's pay */
const PAY_MIN_JOBS = 30;
/** Yearly pay below this is an hourly or monthly figure in the wrong unit */
const PAY_FLOOR = 40_000;
const AMAZON = "amazon";

type CompanyInfo = Pick<CompanyConfig, "key" | "name" | "board">;

export interface Move {
  label: string;
  from: number;
  to: number;
}

const n = (x: number) => formatNumber(x, "en");
const signed = (x: number) => (x > 0 ? `+${n(x)}` : x < 0 ? `−${n(-x)}` : "0");
const pctOf = (m: Move) => (m.from ? ((m.to - m.from) / m.from) * 100 : 0);
const signedPct = (pct: number) => `${signed(roundPct(pct))}%`;
const diff = (m: Move) => m.to - m.from;
const list = (items: string[]) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);
const pct = (part: number, whole: number) => `${n(roundPct((part / whole) * 100))}%`;
const the = (country: string) => (/^(United|Netherlands)/.test(country) ? `the ${country}` : country);
const thousands = (x: number) => `$${n(Math.round(x / 1000))}k`;

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** How many jobs have each key, most first */
function tally(jobs: Job[], keys: (job: Job) => Iterable<string>): [key: string, count: number][] {
  const counts = new Map<string, number>();
  for (const job of jobs) for (const key of keys(job)) counts.set(key, (counts.get(key) ?? 0) + 1);
  return [...counts].sort(([a, x], [b, y]) => y - x || a.localeCompare(b));
}

export type Level = "intern" | "junior" | "staff" | "senior";
/** The level a title states, if any; most don't */
export function levelOf(title: string): Level | undefined {
  if (/\b(intern|interns|internship|working student|werkstudent(in)?)\b/i.test(title)) return "intern";
  if (/\b(junior|jr|entry[- ]level|new grad(uate)?|graduate|early career)\b/i.test(title)) return "junior";
  if (/\b(staff|principal|distinguished)\b/i.test(title)) return "staff";
  if (/\b(senior|sr)\b/i.test(title)) return "senior";
  return undefined;
}

const AI_TITLE = /\b(AI|artificial intelligence|machine learning|ML|LLMs?|GenAI)\b/i;

/** The snapshot a week before `date`, or up to three days older if that day is missing */
export function weekBefore(snapshots: Snapshot[], date: string): Snapshot | undefined {
  const target = addDays(date, -7);
  const base = snapshots.findLast((s) => s.date <= target);
  return base && daysBetween(base.date, target) <= BASE_SLACK ? base : undefined;
}

/**
 * The direct employers whose counts can be compared between two days, and
 * the ones left out with the reason: their source is failing, so the count is
 * frozen, they were added or dropped in between, or the count jumped overnight.
 */
export function comparableEmployers(snapshots: Snapshot[], base: Snapshot, end: Snapshot, companies: CompanyInfo[], failing: ReadonlySet<string>) {
  const span = snapshots.filter((s) => s.date >= base.date && s.date <= end.date);
  const moves: Move[] = [];
  const left: { label: string; reason: string }[] = [];
  for (const c of companies) {
    if (c.board) continue;
    const from = base.companies[c.key];
    const to = end.companies[c.key];
    if (from === undefined && to === undefined) continue;
    const jump = span.slice(1).find((s, i) => {
      const before = span[i]!.companies[c.key] ?? 0;
      const step = Math.abs((s.companies[c.key] ?? 0) - before);
      return step >= JUMP_MIN && step > (before * JUMP_PCT) / 100;
    });
    if (failing.has(c.key)) left.push({ label: c.name, reason: "its source is failing, so the count is out of date" });
    else if (from === undefined || to === undefined) left.push({ label: c.name, reason: "not counted on both days" });
    else if (jump) left.push({ label: c.name, reason: `jumped on ${jump.date}, which may be a fetch problem` });
    else moves.push({ label: c.name, from, to });
  }
  return { moves, left };
}

interface Post {
  lines: string[];
  chart: Chart;
}

interface Context {
  date: string;
  /** every open job of the direct employers at the end of the day */
  jobs: Job[];
  names: Map<string, string>;
  /** how the employers moved in a week, if there is a day to compare with */
  week?: { since: string; moves: Move[] };
}

const bullets = (rows: ChartRow[]) => rows.map((r) => `• ${r.label}: ${r.text}`);

/** Each story returns nothing when its claim doesn't hold that day */
const stories: Record<Story, (c: Context) => Post | undefined> = {
  juniors: ({ jobs }) => {
    const levels = new Map(tally(jobs, (j) => [levelOf(j.title) ?? "none"]));
    const count = (l: Level) => levels.get(l) ?? 0;
    const ratio = Math.floor(count("senior") / Math.max(1, count("junior")));
    if (ratio < 3 || !count("junior")) return undefined;
    const rows = (
      [
        ["Senior", "senior"],
        ["Staff, principal", "staff"],
        ["Internship", "intern"],
        ["Junior, new grad", "junior"],
      ] as const
    ).map(([label, l]) => ({ label, value: count(l), text: n(count(l)) }));
    return {
      lines: [
        `For every junior job in tech, there are ${n(ratio)} senior ones.`,
        "",
        "That is what the job titles say:",
        "",
        ...bullets(rows),
        "",
        'Some entry-level jobs don\'t say "junior", so the real gap is smaller. But this is what a graduate sees when they search.',
        "",
        "Everyone wants experience. Who is giving it?",
        "",
        "How did you get your first job in tech?",
      ],
      chart: { title: `${n(ratio)} senior jobs for every junior one`, subtitle: "Open tech jobs by the level in their title", rows },
    };
  },

  giant: ({ jobs, names }) => {
    const [first, ...others] = tally(jobs, (j) => [j.company]);
    if (!first) return undefined;
    let sum = 0;
    let beaten = 0;
    while (beaten < others.length && sum + others[beaten]![1] < first[1]) sum += others[beaten++]![1];
    if (beaten < 3) return undefined;
    const name = names.get(first[0])!;
    const rows = [first, ...others.slice(0, 5)].map(([k, v]) => ({ label: names.get(k)!, value: v, text: n(v) }));
    return {
      lines: [
        `${name} has more open jobs than the next ${n(beaten)} tech companies combined.`,
        "",
        ...bullets(rows),
        "",
        `That is ${pct(first[1], jobs.length)} of everything we count. So when you read that "tech hiring is up" or "down", ask how much of it is one company.`,
        "",
        "Does the market feel different when you look past the giants?",
      ],
      chart: { title: `${name} vs. the rest of tech hiring`, subtitle: "Open jobs on each company's careers site", rows },
    };
  },

  pay: ({ jobs, names }) => {
    const byCompany = new Map<string, number[]>();
    for (const { company, category, salary } of jobs) {
      if (category !== "engineering" || salary?.currency !== "USD" || salary.unit !== "YEAR" || salary.min < PAY_FLOOR) continue;
      byCompany.set(company, [...(byCompany.get(company) ?? []), (salary.min + salary.max) / 2]);
    }
    const pay = [...byCompany].filter(([, v]) => v.length >= PAY_MIN_JOBS).map(([k, v]) => ({ label: names.get(k)!, value: median(v) }));
    pay.sort((a, b) => b.value - a.value);
    if (pay.length < 8) return undefined;
    const middle = median(pay.map((p) => p.value));
    const rows = [...pay.slice(0, 5), { label: "Middle company", value: middle }].map((p) => ({ ...p, text: thousands(p.value) }));
    return {
      lines: [
        `${rows[0]!.label} lists a typical engineering job at ${rows[0]!.text}. The middle tech company lists ${thousands(middle)}.`,
        "",
        "Highest listed pay for engineers:",
        "",
        ...bullets(rows.slice(0, 5)),
        "",
        `These are the middles of the salary ranges in US dollar job ads, at ${n(pay.length)} companies that publish enough of them. Ranges can be very wide, and stock and bonuses may come on top.`,
        "",
        "Do you skip job ads that don't show the salary?",
      ],
      chart: { title: "Who lists the highest pay for engineers", subtitle: "Typical midpoint of the salary range in US dollar job ads", rows },
    };
  },

  remote: ({ jobs, names }) => {
    const remote = jobs.filter((j) => j.remote).length;
    const rates = ratesOf(jobs, names, (j) => j.remote).slice(0, 5);
    if (!rates[0] || rates[0].value < 50) return undefined;
    const all = { label: "All employers", value: (remote / jobs.length) * 100, text: pct(remote, jobs.length) };
    return {
      lines: [
        `Only ${all.text} of open jobs at tech companies are remote. At ${rates[0].label}, it's ${rates[0].text}.`,
        "",
        "Most remote-friendly employers, by share of their open jobs:",
        "",
        ...bullets(rates),
        "",
        "If you want to work from home, start with the company, not the job board.",
        "",
        "Which company would you add to this list?",
      ],
      chart: { title: "Where the remote tech jobs are", subtitle: `Remote share of open jobs, companies with ${RATE_MIN_JOBS}+ jobs`, rows: [...rates, all] },
    };
  },

  titles: ({ jobs, names }) => {
    const top = tally(jobs, (j) => [j.title.trim()]).slice(0, 5);
    if (!top[0] || /software|developer/i.test(top[0][0])) return undefined;
    const rows = top.map(([label, v]) => ({ label, value: v, text: n(v) }));
    const [lead] = tally(jobs.filter((j) => j.title.trim() === top[0]![0]), (j) => [names.get(j.company)!]);
    const mostly = lead![1] > top[0][1] / 2 ? ` ${n(lead![1])} of those ${n(top[0][1])} are at ${lead![0]}.` : "";
    const engineering = jobs.filter((j) => j.category === "engineering");
    const versions = new Set(engineering.map((j) => j.title.trim())).size;
    return {
      lines: [
        `The most common job title in tech isn't "Software Engineer". It's "${top[0][0]}".`,
        "",
        "The titles we see most often, word for word:",
        "",
        ...bullets(rows),
        "",
        `Engineering is still much bigger, with ${n(engineering.length)} open jobs, but they come under ${n(versions)} different titles.${mostly}`,
        "",
        "Someone has to keep the cloud running.",
        "",
        "Would you have guessed this one?",
      ],
      chart: { title: "The most common job titles in tech", subtitle: "Open jobs with exactly this title", rows },
    };
  },

  movers: ({ week }) => {
    if (!week) return undefined;
    const total: Move = { label: "all", from: week.moves.reduce((s, m) => s + m.from, 0), to: week.moves.reduce((s, m) => s + m.to, 0) };
    const up = week.moves.filter((m) => diff(m) > 0).sort((a, b) => diff(b) - diff(a));
    const down = week.moves.filter((m) => diff(m) < 0).sort((a, b) => diff(a) - diff(b));
    if (!up[0] || !down[0]) return undefined;
    const change = roundPct(pctOf(total));
    const row = (m: Move) => ({ label: m.label, value: diff(m), text: `${signed(diff(m))} (${signedPct(pctOf(m))})` });
    const rows = [...down.slice(0, 3), ...up.slice(0, 3)].map(row);
    const market = change < 0 ? `Tech companies cut their job listings by ${n(-change)}% this week` : change > 0 ? `Tech companies added ${n(change)}% more job listings this week` : "Tech job listings barely moved this week";
    const against = change < 0 ? up : down;
    return {
      lines: [
        `${market}. ${n(against.length)} of them went the other way.`,
        "",
        "Biggest cuts:",
        ...bullets(down.slice(0, 3).map(row)),
        "",
        "Biggest gains:",
        ...bullets(up.slice(0, 3).map(row)),
        "",
        "A listing that disappears can be a filled job, an expired ad or a cancelled one. It is not the same as a layoff.",
        "",
        "Is your team hiring or waiting?",
      ],
      chart: { title: "Who added and who cut job listings", subtitle: `Change in open jobs since ${formatShortDate(week.since)}`, rows },
    };
  },

  ai: ({ jobs, names }) => {
    const isAi = (j: Job) => AI_TITLE.test(j.title);
    const openai = ratesOf(jobs, names, isAi).find((r) => r.label === "OpenAI");
    if (!openai || openai.value >= 40) return undefined;
    const rates = ratesOf(jobs, names, isAi).slice(0, 5);
    const total = jobs.filter(isAi).length;
    const all = { label: "All employers", value: (total / jobs.length) * 100, text: pct(total, jobs.length) };
    const functions = tally(jobs.filter((j) => names.get(j.company) === "OpenAI" && !isAi(j) && j.category), (j) => [j.category!]).slice(0, 3);
    return {
      lines: [
        `Only ${openai.text} of OpenAI's open jobs have AI in the title.`,
        "",
        `The biggest groups among the rest: ${list(functions.map(([k]) => k))}. Building AI takes a whole company around it.`,
        "",
        "Highest share of AI and machine learning titles:",
        "",
        ...bullets(rates),
        "",
        `Across all the companies we track, it's ${all.text}.`,
        "",
        "Has AI made it into your job title yet?",
      ],
      chart: { title: "Who puts AI in the job title", subtitle: "Share of open jobs with AI or machine learning in the title", rows: [...rates, all] },
    };
  },

  cities: ({ jobs }) => {
    const cities = (js: Job[]) => tally(js, (j) => placesOf(j.locations).cities).flatMap(([k, v]) => (getCity(k) ? [{ label: getCity(k)!.name, value: v, text: n(v) }] : []));
    const r = withoutAmazon(jobs, cities);
    if (!r) return undefined;
    return {
      lines: [
        `${r.top} has the most open tech jobs of any city. Take away one company and it drops to number ${r.rank}.`,
        "",
        "That company is Amazon. Without it, the list looks like this:",
        "",
        ...bullets(r.rows),
        "",
        "One employer can make a whole city look like a hiring boom. If you plan to move for work, check how many companies are hiring there, not just how many jobs.",
        "",
        "Which city would you move to for work?",
      ],
      chart: { title: "Top cities for tech jobs, without Amazon", subtitle: `With Amazon, ${r.top} is number 1. Without it, number ${r.rank}`, rows: r.rows },
    };
  },

  age: ({ jobs, date }) => {
    const buckets = [
      ["Under 1 month", 30],
      ["1 to 3 months", 91],
      ["3 to 6 months", 182],
      ["6 to 12 months", 365],
      ["Over a year", Infinity],
    ] as const;
    const ages = jobs.flatMap((j) => (j.postedAt ? [daysBetween(j.postedAt.slice(0, 10), date)] : []));
    const old = ages.filter((a) => a > 182).length;
    if (ages.length < jobs.length * 0.8 || !old || old / ages.length < 0.05) return undefined;
    const rows = buckets.map(([label, max], i) => {
      const v = ages.filter((a) => a <= max && (i === 0 || a > buckets[i - 1]![1])).length;
      return { label, value: v, text: `${n(v)} (${pct(v, ages.length)})` };
    });
    return {
      lines: [
        `1 in ${n(Math.round(ages.length / old))} open tech jobs was posted more than six months ago.`,
        "",
        "How long today's open jobs have been up:",
        "",
        ...bullets(rows),
        "",
        "An old ad isn't always a dead one. Some companies keep one ad open and hire from it all year. But if you applied to one and heard nothing, it may not be about you.",
        "",
        "Do you check the posting date before you apply?",
      ],
      chart: { title: "How old are open tech jobs?", subtitle: "Open jobs by time since they were posted", rows },
    };
  },

  sales: ({ jobs, names }) => {
    const count = (company: string, category: string) => jobs.filter((j) => j.company === company && j.category === category).length;
    const found = tally(jobs, (j) => [j.company])
      .filter(([, v]) => v >= RATE_MIN_JOBS)
      .map(([k]) => ({ label: names.get(k)!, sales: count(k, "sales"), engineering: count(k, "engineering") }))
      .filter((c) => c.sales > c.engineering)
      .sort((a, b) => b.sales - a.sales);
    // nobody is surprised that Salesforce hires salespeople
    const lead = found.find((c) => c.label !== "Salesforce");
    if (found.length < 3 || !lead) return undefined;
    const rows = found.slice(0, 5).map((c) => ({ label: c.label, value: c.sales, text: `${n(c.sales)} vs. ${n(c.engineering)}` }));
    return {
      lines: [
        `${lead.label} has more open jobs in sales than in engineering.`,
        "",
        `It isn't alone. ${n(found.length)} of the tech companies we track do. Sales vs. engineering:`,
        "",
        ...bullets(rows),
        "",
        "Building the product is half the work. Someone has to sell it.",
        "",
        "If you don't write code, tech is hiring you too.",
        "",
        "What is the most underrated non-engineering job in tech?",
      ],
      chart: { title: "More sales jobs than engineering jobs", subtitle: "Open jobs in sales vs. engineering; bars show sales", rows },
    };
  },

  skills: ({ jobs }) => {
    const skills = (js: Job[]) => tally(js, technologiesOf).flatMap(([k, v]) => (getTechnology(k) ? [{ label: getTechnology(k)!.name, value: v, text: n(v) }] : []));
    const r = withoutAmazon(jobs, skills);
    if (!r) return undefined;
    return {
      lines: [
        `${r.top} looks like the most wanted skill in tech. It's an illusion.`,
        "",
        `Take out Amazon's own jobs and it falls to number ${r.rank}. What everyone else asks for:`,
        "",
        ...bullets(r.rows),
        "",
        'Next time you see a "top skills" list, ask who was counted.',
        "",
        "Which skill got you your current job?",
      ],
      chart: { title: "Top skills in tech jobs, without Amazon", subtitle: `Open jobs that name each one. ${r.top} is number 1 only with Amazon`, rows: r.rows },
    };
  },

  interns: ({ jobs, names }) => {
    const interns = jobs.filter((j) => levelOf(j.title) === "intern");
    const rows = tally(interns, (j) => [j.company]).slice(0, 5).map(([k, v]) => ({ label: names.get(k)!, value: v, text: n(v) }));
    if (interns.length < 100 || rows.length < 5) return undefined;
    const held = rows.reduce((s, r) => s + r.value, 0);
    return {
      lines: [
        `There are ${n(interns.length)} tech internships open right now. Five companies have ${pct(held, interns.length)} of them.`,
        "",
        ...bullets(rows),
        "",
        `Internships are only ${pct(interns.length, jobs.length)} of all open jobs at the companies we track, so it pays to know where to look.`,
        "",
        "Know a student who is searching? Send them this list.",
      ],
      chart: { title: "Who has the most tech internships open", subtitle: "Open jobs with an internship in the title", rows },
    };
  },

  fresh: ({ jobs, names, date }) => {
    const fresh = jobs.filter((j) => j.postedAt && daysBetween(j.postedAt.slice(0, 10), date) < 7);
    const rows = tally(fresh, (j) => [j.company]).slice(0, 5).map(([k, v]) => ({ label: names.get(k)!, value: v, text: n(v) }));
    if (rows.length < 5) return undefined;
    return {
      lines: [
        `Only ${pct(fresh.length, jobs.length)} of open tech jobs were posted in the past week.`,
        "",
        `That is ${n(fresh.length)} fresh jobs out of ${n(jobs.length)}. Most came from:`,
        "",
        ...bullets(rows),
        "",
        "The rest have been collecting applications for longer. If your search feels crowded, sort by date first.",
        "",
        "How old is too old for a job ad?",
      ],
      chart: { title: "Who posted the most new jobs this week", subtitle: "Jobs posted in the past 7 days and still open", rows },
    };
  },

  countries: ({ jobs }) => {
    const all = tally(jobs, (j) => placesOf(j.locations).countries).flatMap(([k, v]) => (getCountry(k) ? [{ label: getCountry(k)!.name, value: v, text: n(v) }] : []));
    const us = all.find((c) => c.label === "United States");
    const [first, ...others] = all.filter((c) => c !== us);
    if (!us || !first) return undefined;
    let sum = 0;
    let beaten = 0;
    while (beaten < others.length && sum + others[beaten]!.value < first.value) sum += others[beaten++]!.value;
    if (beaten < 2) return undefined;
    const rows = [first, ...others.slice(0, 5)];
    return {
      lines: [
        `${first.label} has more open tech jobs than ${list(others.slice(0, beaten).map((c) => the(c.label)))} combined.`,
        "",
        `The United States still leads by far, with ${pct(us.value, jobs.length)} of all openings. After it:`,
        "",
        ...bullets(rows),
        "",
        "Most of the companies we track are American, so this shows where they choose to hire abroad.",
        "",
        "Which country would surprise you on this list next year?",
      ],
      chart: { title: "Where tech hires outside the US", subtitle: "Open jobs by country", rows },
    };
  },
};

/** The share of each company's jobs that match, highest first, for companies with enough jobs to tell */
function ratesOf(jobs: Job[], names: Map<string, string>, match: (job: Job) => boolean): ChartRow[] {
  const matched = new Map(tally(jobs.filter(match), (j) => [j.company]));
  return tally(jobs, (j) => [j.company])
    .filter(([, v]) => v >= RATE_MIN_JOBS)
    .map(([k, v]) => ({ label: names.get(k)!, value: ((matched.get(k) ?? 0) / v) * 100, text: pct(matched.get(k) ?? 0, v) }))
    .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
}

/** The leader of a ranking and the place it falls to when Amazon's jobs are left out */
function withoutAmazon(jobs: Job[], ranking: (jobs: Job[]) => ChartRow[]) {
  const top = ranking(jobs)[0]?.label;
  const rest = ranking(jobs.filter((j) => j.company !== AMAZON));
  const rank = rest.findIndex((r) => r.label === top) + 1;
  return top && rank > 1 ? { top, rank, rows: rest.slice(0, 5) } : undefined;
}

export interface Draft {
  story: Story;
  text: string;
  url: string;
  chart: Chart;
  notes: string[];
}

export function draftPost(all: Snapshot[], allJobs: Job[], date: string, companies: CompanyInfo[], failing: ReadonlySet<string>, wanted?: Story): Draft {
  const snapshots = all.filter((s) => s.date <= date);
  const end = snapshots.at(-1);
  // never an older day's numbers under this date
  if (!end || end.date !== date) throw new Error(`no snapshot for ${date}; the latest is ${end?.date ?? "none"}`);
  const names = new Map(companies.filter((c) => !c.board && !failing.has(c.key)).map((c) => [c.key, c.name]));
  const jobs = allJobs.filter((j) => names.has(j.company) && openOn(j, date));
  if (!jobs.length) throw new Error(`no open jobs on ${date}`);
  const base = weekBefore(snapshots, date);
  const compared = base && comparableEmployers(snapshots, base, end, companies, failing);
  const context: Context = { date, jobs, names, week: base && compared && { since: base.date, moves: compared.moves } };

  const first = STORIES.indexOf(wanted ?? storyFor(date));
  const order = wanted ? [wanted] : [...STORIES.slice(first), ...STORIES.slice(0, first)];
  for (const story of order) {
    const post = stories[story](context);
    if (!post) continue;
    const employers = new Set(jobs.map((j) => j.company)).size;
    const source = `Source: ${n(jobs.length)} open jobs on the careers sites of ${n(employers)} tech companies, counted by Workog on ${formatShortDate(date)}.`;
    const url = `${SITE}/analytics/history/${date}`;
    const frozen = companies.filter((c) => !c.board && failing.has(c.key)).map((c) => c.name);
    const notes = [
      `Story: ${story}${story === order[0] ? "" : ` (${order[0]} didn't hold on this day)`}.`,
      ...(frozen.length ? [`Not counted: ${list(frozen)}, because the source is failing and the count is out of date.`] : []),
      ...(story === "movers" ? compared!.left.filter((x) => !frozen.includes(x.label)).map((x) => `Left out ${x.label}: ${x.reason}.`) : []),
      ...(story === "movers" && /-(12-2[2-9]|12-3[01]|01-0[1-9])$/.test(date) ? ["Holiday period: listings usually dip, so be careful calling it a trend."] : []),
      "The linked page counts job boards as well, so its numbers are higher than the post's.",
    ];
    return { story, text: [...post.lines, "", source, `More: ${url}`, "", "#TechJobs #Hiring #JobMarket"].join("\n"), url, chart: post.chart, notes };
  }
  throw new Error(`the story ${wanted ?? ""} doesn't hold on ${date}`);
}

const altText = ({ chart }: Draft) => `${chart.title}. ${chart.subtitle}: ${chart.rows.map((x) => `${x.label} ${x.text}`).join(", ")}.`;

export function draftMarkdown(date: string, draft: Draft): string {
  return [
    `# LinkedIn draft: ${date}`,
    "",
    "```text",
    draft.text,
    "```",
    "",
    `Image alt text: ${altText(draft)}`,
    "",
    "**Check before posting**",
    "",
    ...draft.notes.map((x) => `- ${x}`),
    "",
  ].join("\n");
}

export const failingSources = (run: Pick<Run, "sources">) => new Set(run.sources.filter((s) => s.status === "fallback" || s.broken).map((s) => s.company));

async function main() {
  const args = process.argv.slice(2);
  const root = join(import.meta.dirname, "..");
  const today = new Date().toISOString().slice(0, 10);
  const date = args.find((a) => !a.startsWith("--")) || addDays(today, -1);
  if (daysBetween(date, today) > MAX_AGE_DAYS) throw new Error(`${date} is too long ago: jobs closed since then are gone from data/jobs`);
  const [story] = listArg(args, "story");
  if (story && !STORIES.includes(story as Story)) throw new Error(`unknown story ${story}; one of: ${STORIES.join(", ")}`);
  const run = RunSchema.parse(JSON.parse(await readFile(join(root, "data/runs/latest.json"), "utf8")));
  const jobs = (await readAllJobs(join(root, "data"))).filter((j) => !isMedicine(j));
  const draft = draftPost(await getSnapshots(), jobs, date, await getCompanies(), failingSources(run), story as Story | undefined);
  const md = draftMarkdown(date, draft);
  const [out = join(root, "marketing/linkedin/daily", `${date}.md`)] = listArg(args, "out");
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, md);
  const png = renderPng(chartSvg(draft.chart));
  await writeFile(`${out.replace(/\.md$/, "")}.png`, png);
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, md);
  console.log(md);
  if (args.includes("--buffer")) {
    const key = process.env.BUFFER_API_KEY;
    if (!key) console.log("(BUFFER_API_KEY not set, no draft saved in Buffer)");
    else {
      const id = await saveDraft({ date, text: draft.text, url: draft.url, alt: altText(draft), png }, key);
      console.log(id ? "Saved as a draft in Buffer." : `Buffer already has a post for ${date}; delete it there to send another.`);
    }
  }
}

if (import.meta.main) await main();
