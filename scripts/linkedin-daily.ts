/**
 * Drafts a LinkedIn post from one day's open tech jobs, with a chart, for a
 * person to check. Nothing is sent to LinkedIn, except with --publish, which
 * puts the post on your own profile (scripts/linkedin-api.ts) given
 * LINKEDIN_ACCESS_TOKEN, from bun run linkedin:token. With --page as well it goes
 * to the company page LINKEDIN_ORGANIZATION_ID. Both can stand in .env, which
 * git ignores. --dry-run shows what --publish would send.
 *
 *   bun scripts/linkedin-daily.ts [YYYY-MM-DD] [--story=juniors] [--template=2]
 *
 * Without a date it takes yesterday (UTC). The market picks the story: of the
 * 14, the one whose number changed most in a week goes first, balanced with how
 * long ago each was last posted, and none comes back within a week. Each story
 * has three templates, and the one unused for longest is taken. What was posted
 * is read from the receipts of scripts/linkedin-publish.ts, given GITHUB_TOKEN.
 *
 * Each story makes a claim computed from that day's jobs; when the claim doesn't
 * hold, the story steps aside, so a post never says something the numbers don't.
 *
 * Only direct employers count. The job boards (Arbeitnow, We Work Remotely...)
 * swing by hundreds of jobs a day and repeat other companies' jobs.
 *
 * Writes marketing/linkedin/daily/<date>.md, or to the file in --out=, with
 * the chart in a .png and the post in a .json beside it. In GitHub Actions it
 * also adds the draft to the run's page, where the chart is under Artifacts.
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
import { postBody, publish } from "./linkedin-api.ts";
import { type Chart, type ChartRow, chartSvg } from "./linkedin-chart.ts";
import { postedTemplates } from "./linkedin-publish.ts";

const SITE = process.env.SITE_URL ?? "https://workog.com";

/** Neighbours differ in subject: the order decides between stories that are equally due */
export const STORIES = ["juniors", "giant", "pay", "remote", "titles", "movers", "ai", "cities", "age", "sales", "skills", "interns", "fresh", "countries"] as const;
export type Story = (typeof STORIES)[number];

/** Templates each story has */
export const TEMPLATES = 3;

/** The day the first story ran */
const FIRST_DAY = "2026-12-27";
/** A number below `size` that goes up by one a day */
const turn = (date: string, size: number) => ((daysBetween(FIRST_DAY, date) % size) + size) % size;

/** A story isn't told again within this many days */
const REST_DAYS = 7;
/** After this many days a story is as due as one never told */
const DUE_DAYS = 28;
/** A bigger weekly change than this, in percent, counts no more */
const NEWS_CAP = 10;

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

/** Remembers the answer for each job: a post looks at the same jobs several times */
function perJob<T>(answer: (job: Job) => T): (job: Job) => T {
  const known = new WeakMap<Job, T>();
  return (job) => {
    if (!known.has(job)) known.set(job, answer(job));
    return known.get(job)!;
  };
}
const placesIn = perJob((job) => placesOf(job.locations));
const skillsIn = perJob((job) => [...technologiesOf(job)]);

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
  /** the same claim told in different ways; each ends with a question. One that doesn't fit the day is undefined */
  templates: (string[] | undefined)[];
  chart: Chart;
  /** the story's main number, to see how much it moved in a week */
  signal: number;
  /** that number in words, to follow "A week ago," */
  fact?: string;
  /** how newsworthy the day is, in percent, where that isn't the move of the signal */
  news?: number;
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
      templates: [
        [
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
        [
          `${n(count("junior"))} junior jobs. ${n(count("senior"))} senior jobs. That is tech hiring right now.`,
          "",
          "Open jobs by the level in their title:",
          "",
          ...bullets(rows),
          "",
          "Many titles name no level, so these aren't all the jobs. But today's juniors are the seniors everyone will be looking for in a few years.",
          "",
          "Who took a chance on you early in your career?",
        ],
        [
          `Looking for your first tech job? Only ${pct(count("junior"), jobs.length)} of open jobs say "junior" or "new grad" in the title.`,
          "",
          "What the titles say instead:",
          "",
          ...bullets(rows),
          "",
          "So don't search for the word alone. Some entry-level jobs never use it.",
          "",
          "What would you tell someone who is applying for a first job?",
        ],
      ],
      signal: count("senior") / count("junior"),
      fact: `there were ${n(ratio)} senior jobs for every junior one`,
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
      templates: [
        [
          `${name} has more open jobs than the next ${n(beaten)} tech companies combined.`,
          "",
          ...bullets(rows),
          "",
          `That is ${pct(first[1], jobs.length)} of everything we count. So when you read that "tech hiring is up" or "down", ask how much of it is one company.`,
          "",
          "Does the market feel different when you look past the giants?",
        ],
        [
          `${pct(first[1], jobs.length)} of the open tech jobs we count are at one company: ${name}.`,
          "",
          "The longest job lists:",
          "",
          ...bullets(rows),
          "",
          `The next ${n(beaten)} companies together don't reach the first one.`,
          "",
          "Would you rather be one of many at a giant or one of a few at a startup?",
        ],
        [
          `Take ${name} away, and ${n(first[1])} open tech jobs disappear from our count.`,
          "",
          ...bullets(rows),
          "",
          `One employer has ${pct(first[1], jobs.length)} of all the openings. Many headlines about the tech job market are really about a few very large companies.`,
          "",
          "Which of these would you apply to?",
        ],
      ],
      signal: first[1] / jobs.length,
      fact: `it was ${pct(first[1], jobs.length)}`,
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
    const caveat = `These are the middles of the salary ranges in US dollar job ads, at ${n(pay.length)} companies that publish enough of them. Ranges can be very wide, and stock and bonuses may come on top.`;
    // from the rounded figures, so that it adds up for the reader
    const gap = `$${n(Math.round(pay[0]!.value / 1000) - Math.round(middle / 1000))}k`;
    const rows = [...pay.slice(0, 5), { label: "Middle company", value: middle }].map((p) => ({ ...p, text: thousands(p.value) }));
    return {
      templates: [
        [
          `${rows[0]!.label} lists a typical engineering job at ${rows[0]!.text}. The middle tech company lists ${thousands(middle)}.`,
          "",
          "Highest listed pay for engineers:",
          "",
          ...bullets(rows.slice(0, 5)),
          "",
          caveat,
          "",
          "Do you skip job ads that don't show the salary?",
        ],
        [
          `${thousands(middle)} a year. That is what the middle tech company lists for an engineering job.`,
          "",
          "At the top, it looks like this:",
          "",
          ...bullets(rows.slice(0, 5)),
          "",
          caveat,
          "",
          "Is that more or less than you expected?",
        ],
        [
          `From the middle tech company to the best-paying one: ${gap} more a year for an engineer.`,
          "",
          "Typical listed pay:",
          "",
          ...bullets(rows),
          "",
          caveat,
          "",
          "Would you change jobs for that difference?",
        ],
      ],
      signal: middle,
      fact: `the middle company listed ${thousands(middle)}`,
      chart: { title: "Who lists the highest pay for engineers", subtitle: "Typical midpoint of the salary range in US dollar job ads", rows },
    };
  },

  remote: ({ jobs, names }) => {
    const remote = jobs.filter((j) => j.remote).length;
    const rates = ratesOf(jobs, names, (j) => j.remote).slice(0, 5);
    if (!rates[0] || rates[0].value < 50 || remote > jobs.length / 4) return undefined;
    const all = { label: "All employers", value: (remote / jobs.length) * 100, text: pct(remote, jobs.length) };
    return {
      templates: [
        [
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
        [
          `${n(remote)} of ${n(jobs.length)} open tech jobs are remote.`,
          "",
          "The companies where it's most common:",
          "",
          ...bullets(rates),
          "",
          `At these companies remote is normal. Across the whole market it's ${all.text}.`,
          "",
          "Would you take a lower salary to work from home?",
        ],
        [
          "Want a remote tech job? Start with these five companies.",
          "",
          "Remote share of their open jobs:",
          "",
          ...bullets(rates),
          "",
          `Elsewhere it gets harder: across all the companies we track, only ${all.text} of open jobs are remote.`,
          "",
          "Remote, hybrid or office: what do you look for?",
        ],
      ],
      signal: remote / jobs.length,
      fact: `${all.text} of all open jobs were remote`,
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
      templates: [
        [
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
        [
          `${n(top[0][1])} open tech jobs have exactly the same title: "${top[0][0]}".`,
          "",
          "No other title comes up as often:",
          "",
          ...bullets(rows),
          "",
          `Engineers have more jobs to choose from, ${n(engineering.length)} in all, but under ${n(versions)} different titles.${mostly}`,
          "",
          "What is the strangest job title you've seen?",
        ],
        [
          "Quick quiz: what is the most common job title in tech?",
          "",
          "The answer, word for word from the job ads:",
          "",
          ...bullets(rows),
          "",
          `"Software Engineer" isn't first because companies write it in so many ways. We count ${n(versions)} different titles in engineering alone.${mostly}`,
          "",
          "Did you get it right?",
        ],
      ],
      signal: top[0][1],
      fact: `the top title had ${n(top[0][1])} open jobs`,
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
    const biggest = -diff(down[0]) > diff(up[0]) ? down[0] : up[0];
    const overall = `All ${n(week.moves.length)} companies we could compare: ${change ? signedPct(change) : "no change"}. A listing that disappears can be a filled job, an expired ad or a cancelled one. It is not the same as a layoff.`;
    return {
      templates: [
        [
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
        [
          `${biggest.label} made the biggest move in tech hiring this week: ${row(biggest).text} open jobs.`,
          "",
          "Up:",
          ...bullets(up.slice(0, 3).map(row)),
          "",
          "Down:",
          ...bullets(down.slice(0, 3).map(row)),
          "",
          overall,
          "",
          "Did you expect that?",
        ],
        [
          `${n(up.length)} tech companies have more open jobs than a week ago. ${n(down.length)} have fewer.`,
          "",
          "Biggest gains:",
          ...bullets(up.slice(0, 3).map(row)),
          "",
          "Biggest cuts:",
          ...bullets(down.slice(0, 3).map(row)),
          "",
          overall,
          "",
          "Which side is your company on?",
        ],
      ],
      signal: pctOf(total),
      // a normal week moves the total by a percent or two
      news: Math.abs(pctOf(total)) * 3,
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
      templates: [
        [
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
        [
          `${all.text} of open tech jobs have AI or machine learning in the title.`,
          "",
          "Where it's most common:",
          "",
          ...bullets(rates),
          "",
          `And at OpenAI? Only ${openai.text}. Its biggest groups among the rest: ${list(functions.map(([k]) => k))}.`,
          "",
          "Is AI in a job title a plus for you or a warning sign?",
        ],
        rates[0]!.label !== "OpenAI"
          ? [
            `${rates[0]!.label} has AI in ${rates[0]!.text} of its job titles. OpenAI has it in ${openai.text}.`,
              "",
              "The highest shares among the companies we track:",
              "",
              ...bullets(rates),
              "",
              `The average is ${all.text}. A title says little about how much AI work is in the job, so read the description.`,
              "",
              "Would you apply to a job because it says AI?",
            ]
          : undefined,
      ],
      signal: total / jobs.length,
      fact: `the average was ${all.text}`,
      chart: { title: "Who puts AI in the job title", subtitle: "Share of open jobs with AI or machine learning in the title", rows: [...rates, all] },
    };
  },

  cities: ({ jobs }) => {
    const cities = (js: Job[]) => tally(js, (j) => placesIn(j).cities).flatMap(([k, v]) => (getCity(k) ? [{ label: getCity(k)!.name, value: v, text: n(v) }] : []));
    const r = withoutAmazon(jobs, cities);
    if (!r) return undefined;
    return {
      templates: [
        [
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
        [
          `Without Amazon, the top city for tech jobs is ${r.rows[0]!.label}, not ${r.top}.`,
          "",
          "Open jobs at everyone else:",
          "",
          ...bullets(r.rows),
          "",
          `Count Amazon too, and ${r.top} jumps from number ${r.rank} to number 1.`,
          "",
          "Is your city on the list?",
        ],
        [
          "Thinking of moving for a tech job? These five cities have the most openings.",
          "",
          ...bullets(r.rows),
          "",
          `Amazon isn't counted here. Its own jobs alone would put ${r.top} first, and that says more about Amazon than about the city.`,
          "",
          "What matters more to you, the city or the job?",
        ],
      ],
      signal: r.rows[0]!.value,
      fact: `${r.rows[0]!.label} had ${r.rows[0]!.text} open jobs`,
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
      templates: [
        [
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
        [
          `${n(old)} open tech jobs were posted more than six months ago.`,
          "",
          `That is ${pct(old, ages.length)} of them. The full picture:`,
          "",
          ...bullets(rows),
          "",
          "Some are ads that a company keeps open all year. Others may just be forgotten. From the outside you can't tell, so ask before you spend an evening on the application.",
          "",
          "Have you ever got an answer from an old job ad?",
        ],
        [
          `${pct(rows[0]!.value, ages.length)} of open tech jobs were posted in the past 30 days.`,
          "",
          "How old the ads are:",
          "",
          ...bullets(rows),
          "",
          `At the other end, ${pct(old, ages.length)} have been up for more than six months. The posting date is worth a look before you write a cover letter.`,
          "",
          "What is the oldest job ad you've applied to?",
        ],
      ],
      signal: old / ages.length,
      fact: `${pct(old, ages.length)} of them were older than six months`,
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
      templates: [
        [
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
        [
          `At ${n(found.length)} tech companies, sales has more open jobs than engineering.`,
          "",
          "Sales vs. engineering:",
          "",
          ...bullets(rows),
          "",
          "Tech companies don't only need people who code.",
          "",
          "Building or selling: which side are you on?",
        ],
        [
          `${lead.label} is looking for ${n(lead.sales)} people in sales and ${n(lead.engineering)} in engineering.`,
          "",
          "More tech companies where sales is ahead:",
          "",
          ...bullets(rows.filter((x) => x.label !== lead.label)),
          "",
          "If you're good with people, there is a place for you in tech.",
          "",
          "Did you come to tech from another field?",
        ],
      ],
      signal: lead.sales / Math.max(1, lead.engineering),
      fact: `${lead.label} had ${n(lead.sales)} in sales and ${n(lead.engineering)} in engineering`,
      chart: { title: "More sales jobs than engineering jobs", subtitle: "Open jobs in sales vs. engineering; bars show sales", rows },
    };
  },

  skills: ({ jobs }) => {
    const skills = (js: Job[]) => tally(js, skillsIn).flatMap(([k, v]) => (getTechnology(k) ? [{ label: getTechnology(k)!.name, value: v, text: n(v) }] : []));
    const r = withoutAmazon(jobs, skills);
    if (!r) return undefined;
    return {
      templates: [
        [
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
        [
          `Leave out Amazon, and the skill most tech jobs ask for is ${r.rows[0]!.label}.`,
          "",
          "Open jobs that name each one:",
          "",
          ...bullets(r.rows),
          "",
          `With Amazon it would be ${r.top}, which is only number ${r.rank} everywhere else.`,
          "",
          "Which of these do you use every day?",
        ],
        [
          "What should you learn next? This is what tech job ads ask for most.",
          "",
          ...bullets(r.rows),
          "",
          `We left out Amazon's jobs, because they alone lift ${r.top} from number ${r.rank} to number 1.`,
          "",
          "Which one would you learn first?",
        ],
      ],
      signal: r.rows[0]!.value,
      fact: `${r.rows[0]!.text} jobs asked for ${r.rows[0]!.label}`,
      chart: { title: "Top skills in tech jobs, without Amazon", subtitle: `Open jobs that name each one. ${r.top} is number 1 only with Amazon`, rows: r.rows },
    };
  },

  interns: ({ jobs, names }) => {
    const interns = jobs.filter((j) => levelOf(j.title) === "intern");
    const rows = tally(interns, (j) => [j.company]).slice(0, 5).map(([k, v]) => ({ label: names.get(k)!, value: v, text: n(v) }));
    if (interns.length < 100 || rows.length < 5) return undefined;
    const held = rows.reduce((s, r) => s + r.value, 0);
    return {
      templates: [
        [
          `There are ${n(interns.length)} tech internships open right now. Five companies have ${pct(held, interns.length)} of them.`,
          "",
          ...bullets(rows),
          "",
          `Internships are only ${pct(interns.length, jobs.length)} of all open jobs at the companies we track, so it pays to know where to look.`,
          "",
          "Know a student who is searching? Send them this list.",
        ],
        [
          `Students: these five companies have ${pct(held, interns.length)} of the tech internships open right now.`,
          "",
          ...bullets(rows),
          "",
          `We count ${n(interns.length)} internships in all, ${pct(interns.length, jobs.length)} of every open job on our list.`,
          "",
          "Where did you do your first internship?",
        ],
        [
          `1 in ${n(Math.round(jobs.length / interns.length))} open tech jobs is an internship.`,
          "",
          "The companies with the most:",
          "",
          ...bullets(rows),
          "",
          `Together they have ${pct(held, interns.length)} of all ${n(interns.length)}. If you're a student, start there, then look at the smaller names.`,
          "",
          "What should every intern ask in the first week?",
        ],
      ],
      signal: interns.length,
      fact: `there were ${n(interns.length)} internships`,
      chart: { title: "Who has the most tech internships open", subtitle: "Open jobs with an internship in the title", rows },
    };
  },

  fresh: ({ jobs, names, date }) => {
    const fresh = jobs.filter((j) => {
      const age = j.postedAt ? daysBetween(j.postedAt.slice(0, 10), date) : -1;
      // some employers move the date later when they renew an ad
      return age >= 0 && age < 7;
    });
    const rows = tally(fresh, (j) => [j.company]).slice(0, 5).map(([k, v]) => ({ label: names.get(k)!, value: v, text: n(v) }));
    if (rows.length < 5) return undefined;
    return {
      templates: [
        [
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
        [
          `${n(fresh.length)} open tech jobs are less than a week old.`,
          "",
          "Most came from:",
          "",
          ...bullets(rows),
          "",
          `That is ${pct(fresh.length, jobs.length)} of everything open. If you're searching, look at the new ones first.`,
          "",
          "How soon after a job is posted do you apply?",
        ],
        [
          "Who is hiring this week? These five companies posted the most new tech jobs.",
          "",
          ...bullets(rows),
          "",
          `In total, ${n(fresh.length)} open jobs were posted in the past seven days, ${pct(fresh.length, jobs.length)} of all we count.`,
          "",
          "Would you work at one of them?",
        ],
      ],
      signal: fresh.length / jobs.length,
      fact: `it was ${pct(fresh.length, jobs.length)}`,
      chart: { title: "Who posted the most new jobs this week", subtitle: "Jobs posted in the past 7 days and still open", rows },
    };
  },

  countries: ({ jobs }) => {
    const all = tally(jobs, (j) => placesIn(j).countries).flatMap(([k, v]) => (getCountry(k) ? [{ label: getCountry(k)!.name, value: v, text: n(v) }] : []));
    const us = all.find((c) => c.label === "United States");
    const [first, ...others] = all.filter((c) => c !== us);
    if (!us || !first) return undefined;
    let sum = 0;
    let beaten = 0;
    while (beaten < others.length && sum + others[beaten]!.value < first.value) sum += others[beaten++]!.value;
    if (beaten < 2) return undefined;
    const rows = [first, ...others.slice(0, 5)];
    return {
      templates: [
        [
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
        [
          `Outside the United States, tech companies hire most in ${the(first.label)}.`,
          "",
          ...bullets(rows),
          "",
          `That is more than ${list(others.slice(0, beaten).map((c) => the(c.label)))} together. The United States has ${pct(us.value, jobs.length)} of all openings, and most of the companies we track are American.`,
          "",
          "Is your country on the list?",
        ],
        [
          `${first.text} open tech jobs are in ${the(first.label)}. No other country outside the US comes close.`,
          "",
          "The next ones:",
          "",
          ...bullets(rows.slice(1)),
          "",
          `The United States has ${pct(us.value, jobs.length)} of all openings. Most of the companies we track are American, so this is a picture of where they hire abroad.`,
          "",
          "Which country do you think will be next?",
        ],
      ],
      signal: first.value,
      fact: `${the(first.label)} had ${first.text} open tech jobs`,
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
  /** 1 to TEMPLATES */
  template: number;
  text: string;
  url: string;
  chart: Chart;
  notes: string[];
}

export interface Choice {
  /** tell this story, or fail when its claim doesn't hold */
  story?: Story;
  template?: number;
  /** the day each template was last posted */
  used?: ReadonlyMap<string, string>;
  /** the first day whose open jobs can still be recounted */
  oldest?: string;
}

/** The key of a template in Choice.used */
export const templateKey = (story: string, template: number) => `${story}-${template}`;

export function draftPost(all: Snapshot[], allJobs: Job[], date: string, companies: CompanyInfo[], failing: ReadonlySet<string>, choice: Choice = {}): Draft {
  const { used = new Map<string, string>(), oldest = "" } = choice;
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

  // the same stories now and a week ago, at the employers that can be compared
  const steady = new Set(compared?.moves.map((m) => m.label));
  const isSteady = (j: Job) => steady.has(names.get(j.company) ?? "");
  const past = base && base.date >= oldest ? allJobs.filter((j) => isSteady(j) && openOn(j, base.date)) : [];
  const now = past.length ? jobs.filter(isSteady) : [];

  const candidates = STORIES.flatMap((story, i) => {
    if (choice.story && story !== choice.story) return [];
    const post = stories[story](context);
    if (!post) return [];
    const before = past.length ? stories[story]({ date: base!.date, jobs: past, names }) : undefined;
    const after = before && stories[story]({ date, jobs: now, names });
    const change = before?.signal && after ? (after.signal / before.signal - 1) * 100 : undefined;
    const last = Array.from({ length: TEMPLATES }, (_, t) => used.get(templateKey(story, t + 1)) ?? "").sort().at(-1)!;
    const rested = last ? Math.max(0, daysBetween(last, date)) : DUE_DAYS;
    const score = Math.min(post.news ?? Math.abs(change ?? 0), NEWS_CAP) + Math.min(rested, DUE_DAYS) / 4;
    // only when leaving some employers out doesn't change the number in the post
    const trend = before?.fact && after?.fact === post.fact && before.fact !== post.fact ? `A week ago, ${before.fact}.` : undefined;
    return [{ story, post, change, rested, score, trend, order: (i - turn(date, STORIES.length) + STORIES.length) % STORIES.length }];
  });
  const rested = candidates.filter((c) => c.rested >= REST_DAYS);
  const pick = (rested.length ? rested : candidates).sort((a, b) => b.score - a.score || a.order - b.order)[0];
  if (!pick) throw new Error(`the story ${choice.story ?? ""} doesn't hold on ${date}`);
  const { story, post, change, trend } = pick;

  const fitting = post.templates.flatMap((lines, t) => (lines ? [{ lines, template: t + 1, last: used.get(templateKey(story, t + 1)) ?? "", order: (t - turn(date, TEMPLATES) + TEMPLATES) % TEMPLATES }] : []));
  const chosen = choice.template ? fitting.find((x) => x.template === choice.template) : fitting.sort((a, b) => a.last.localeCompare(b.last) || a.order - b.order)[0];
  if (!chosen) throw new Error(`the story ${story} has no template ${choice.template} for ${date}`);
  const { lines, template } = chosen;

  const employers = new Set(jobs.map((j) => j.company)).size;
  const source = `Source: ${n(jobs.length)} open jobs on the careers sites of ${n(employers)} tech companies, counted by Workog on ${formatShortDate(date)}.`;
  const url = `${SITE}/analytics/history/${date}`;
  const frozen = companies.filter((c) => !c.board && failing.has(c.key)).map((c) => c.name);
  const why = choice.story ? "asked for" : post.news !== undefined ? `total listings moved ${signedPct(post.signal)} in a week` : change === undefined ? "its turn" : `its main number moved ${signedPct(change)} in a week`;
  const notes = [
    `Story: ${story}, template ${template} of ${TEMPLATES} (${why}).`,
    ...(frozen.length ? [`Not counted: ${list(frozen)}, because the source is failing and the count is out of date.`] : []),
    ...(story === "movers" ? compared!.left.filter((x) => !frozen.includes(x.label)).map((x) => `Left out ${x.label}: ${x.reason}.`) : []),
    ...(story === "movers" && /-(12-2[2-9]|12-3[01]|01-0[1-9])$/.test(date) ? ["Holiday period: listings usually dip, so be careful calling it a trend."] : []),
    "The linked page counts job boards as well, so its numbers are higher than the post's.",
  ];
  const body = trend ? [...lines.slice(0, -1), trend, "", lines.at(-1)!] : lines;
  return { story, template, text: [...body, "", source, `More: ${url}`, "", "#TechJobs #Hiring #JobMarket"].join("\n"), url, chart: post.chart, notes };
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
  const [template] = [...listArg(args, "template")].map(Number);
  if (template !== undefined && !(Number.isInteger(template) && template >= 1 && template <= TEMPLATES)) throw new Error(`--template takes a number from 1 to ${TEMPLATES}`);
  const { GITHUB_REPOSITORY: repo, GITHUB_TOKEN: githubToken } = process.env;
  const used = repo && githubToken ? await postedTemplates(STORIES, TEMPLATES, repo, githubToken) : undefined;
  const run = RunSchema.parse(JSON.parse(await readFile(join(root, "data/runs/latest.json"), "utf8")));
  const jobs = (await readAllJobs(join(root, "data"))).filter((j) => !isMedicine(j));
  const draft = draftPost(await getSnapshots(), jobs, date, await getCompanies(), failingSources(run), { story: story as Story | undefined, template, used, oldest: addDays(today, -MAX_AGE_DAYS) });
  const md = draftMarkdown(date, draft);
  const [out = join(root, "marketing/linkedin/daily", `${date}.md`)] = listArg(args, "out");
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, md);
  const png = renderPng(chartSvg(draft.chart));
  await writeFile(`${out.replace(/\.md$/, "")}.png`, png);
  // what scripts/linkedin-publish.ts and scripts/facebook-publish.ts post
  await writeFile(`${out.replace(/\.md$/, "")}.json`, JSON.stringify({ date, story: draft.story, template: draft.template, text: draft.text, url: draft.url, alt: altText(draft) }, null, 2));
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, md);
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `date=${date}\nstory=${draft.story}\ntemplate=${draft.template}\n`);
  console.log(md);
  const token = process.env.LINKEDIN_ACCESS_TOKEN;
  const onPage = args.includes("--page");
  const organization = onPage ? process.env.LINKEDIN_ORGANIZATION_ID : undefined;
  const where = onPage ? "the company page" : "your own profile";
  const receipt = join(root, "marketing/linkedin/daily", `${date}.${onPage ? "page" : "profile"}.published`);
  if (args.includes("--publish")) {
    if (!token || (onPage && !organization)) throw new Error(`--publish needs LINKEDIN_ACCESS_TOKEN${onPage ? " and LINKEDIN_ORGANIZATION_ID" : ""}`);
    const before = await readFile(receipt, "utf8").catch(() => undefined);
    if (before) return console.log(`Already published on ${where}: ${before.trim()}\nNothing sent. To post it again, delete ${receipt}`);
    const link = await publish({ text: draft.text, url: draft.url, alt: altText(draft), png }, token, organization);
    if (link) await writeFile(receipt, `${link}\n`);
    console.log(link ? `Published on ${where}: ${link}` : `The page already has a post for ${date}; nothing published.`);
  } else if (args.includes("--dry-run")) {
    const author = onPage ? `urn:li:organization:${organization ?? "<LINKEDIN_ORGANIZATION_ID>"}` : "urn:li:person:<your profile's ID>";
    const body = postBody({ text: draft.text, alt: altText(draft) }, author, "<the uploaded image>");
    console.log(`Dry run: nothing was sent. --publish would upload the image (${n(png.byteLength)} bytes) and post on ${where}:\n${JSON.stringify(body, null, 2)}`);
    console.log(`Access token: ${!token ? "not set" : token.startsWith("WPL_AP") ? "wrong, this is the app's client secret" : "set"}.${onPage ? ` Organization ID: ${organization ? "set" : "not set"}.` : ""}`);
  }
}

if (import.meta.main) await main();
