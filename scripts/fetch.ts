/**
 * Daily pipeline: fetch every company, normalize and validate, run sanity
 * checks, merge with the company's previous jobs in data/jobs (layout in
 * src/lib/job-files.ts), move jobs closed past the retention window to
 * data/archive (src/lib/archive.ts), then write the job files, runs/seen.json,
 * runs/latest.json, runs/changes.json, the day's line in runs/history.json and
 * the day's snapshot in history/<date>.json.
 *
 *   bun scripts/fetch.ts            # all companies
 *   bun scripts/fetch.ts figma      # only the listed company keys
 *   bun scripts/fetch.ts --all      # ignore maxJobs and fetch every job
 *   bun scripts/fetch.ts --skip=siemens  # every company but these keys, to leave slow or broken ones out
 *   bun scripts/fetch.ts figma --part=out --started-at=<time>  # one board's result, for scripts/collect.ts
 *
 * A source that fails or fails a sanity check keeps yesterday's file and is
 * reported as "fallback"; that never fails the process. Every write is staged
 * and applied together at the end (StagedWrites), so a run that crashes leaves
 * data/ as the last run left it. In GitHub Actions the
 * script sets the step output `changed=true|false`, ignoring lastSeenAt, so the
 * workflow can stop before committing and deploying when nothing is new.
 * History and snapshots alone never count as a change: a day with no commit had no new or
 * closed jobs, so readers fill the gap from the day before.
 */
import { appendFile, copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import { z } from "zod";
import {
  clearStaged,
  readAllJobs,
  readCompanyJobs,
  readSeen,
  type Seen,
  seenFile,
  seenJson,
  StagedWrites,
  writeCompanyJobs,
} from "../src/lib/job-files.ts";
import { readCompanyArchive, toArchived, updateArchive } from "../src/lib/archive.ts";
import { makeJobSlug } from "../src/lib/normalize.ts";
import {
  CompanyConfigSchema,
  type ArchivedJob,
  type CompanyConfig,
  type HistoryDay,
  HistoryDaySchema,
  type Job,
  JobSchema,
  type Run,
  RunSchema,
  type SourceRun,
  SourceRunSchema,
} from "../src/lib/schema.ts";
import { salaryFromText } from "../src/lib/salary.ts";
import { amazon } from "./fetchers/amazon.ts";
import { apple } from "./fetchers/apple.ts";
import { arbeitnow } from "./fetchers/arbeitnow.ts";
import { arbeitsagentur } from "./fetchers/arbeitsagentur.ts";
import { ashby } from "./fetchers/ashby.ts";
import { avature } from "./fetchers/avature.ts";
import { asklepios } from "./fetchers/asklepios.ts";
import { eightfold } from "./fetchers/eightfold.ts";
import { eures } from "./fetchers/eures.ts";
import { google } from "./fetchers/google.ts";
import { greenhouse } from "./fetchers/greenhouse.ts";
import { hausaerzteverband } from "./fetchers/hausaerzteverband.ts";
import { helios } from "./fetchers/helios.ts";
import { jobroom } from "./fetchers/jobroom.ts";
import { jobtech } from "./fetchers/jobtech.ts";
import { kosta } from "./fetchers/kosta.ts";
import { kvb } from "./fetchers/kvb.ts";
import { lever } from "./fetchers/lever.ts";
import { nhs } from "./fetchers/nhs.ts";
import { oracle } from "./fetchers/oracle.ts";
import { rexx } from "./fetchers/rexx.ts";
import { servicenow } from "./fetchers/servicenow.ts";
import { smartrecruiters } from "./fetchers/smartrecruiters.ts";
import { weworkremotely } from "./fetchers/weworkremotely.ts";
import { workday } from "./fetchers/workday.ts";
import { workingnomads } from "./fetchers/workingnomads.ts";
import { mapLimit, requestStats } from "./fetchers/http.ts";
import { listArg } from "./args.ts";
import { writeSnapshot } from "./snapshot.ts";
import type { Fetcher, NormalizedJob } from "./fetchers/types.ts";

const DATA_DIR = join(import.meta.dirname, "..", "data");
/** closed jobs keep their page this long, then move to data/archive */
const CLOSED_RETENTION_DAYS = 14;
/**
 * An open job closes once this many successful runs in a row missed it. The
 * paginated boards (arbeitnow, nhs, eures) skip some jobs at random in each
 * run, and most of those come back in the next one.
 */
export const CLOSE_AFTER_MISSES = 2;
/** fall back if a source returns fewer than this share of its previous open jobs */
const MIN_KEEP_RATIO = 0.5;
/** fall back if more than this share of a source's jobs fail validation */
const MAX_INVALID_RATIO = 0.2;
/** a source that falls back this many runs in a row is marked broken */
const BROKEN_AFTER = 3;
/**
 * Most companies fetched at once. 37 of them share Greenhouse's API, and each
 * source also limits its own parallel requests (mapLimit), so this bounds both
 * the load on shared hosts and how many companies' jobs are in memory.
 */
const COMPANY_CONCURRENCY = 12;

const fetchers: Record<string, Fetcher<any>> = {
  [greenhouse.name]: greenhouse,
  [apple.name]: apple,
  [google.name]: google,
  [amazon.name]: amazon,
  [ashby.name]: ashby,
  [lever.name]: lever,
  [smartrecruiters.name]: smartrecruiters,
  [servicenow.name]: servicenow,
  [workday.name]: workday,
  [eightfold.name]: eightfold,
  [avature.name]: avature,
  [arbeitnow.name]: arbeitnow,
  [arbeitsagentur.name]: arbeitsagentur,
  [helios.name]: helios,
  [asklepios.name]: asklepios,
  [oracle.name]: oracle,
  [eures.name]: eures,
  [nhs.name]: nhs,
  [jobtech.name]: jobtech,
  [jobroom.name]: jobroom,
  [rexx.name]: rexx,
  [kosta.name]: kosta,
  [kvb.name]: kvb,
  [hausaerzteverband.name]: hausaerzteverband,
  [workingnomads.name]: workingnomads,
  [weworkremotely.name]: weworkremotely,
};

const NormalizedJobSchema = JobSchema.omit({
  slug: true,
  firstSeenAt: true,
  lastSeenAt: true,
  closedAt: true,
  missedRuns: true,
}).extend({ originalId: z.string().min(1) });

interface FetchResult {
  fetched: number;
  invalid: number;
  jobs: NormalizedJob[];
  /**
   * Set to the company's maxJobs when it cut the list short. A missing job may
   * then only have fallen outside the cap (sources don't sort strictly by
   * posting date), so it can't be called closed.
   */
  cap?: number;
}

async function readJson<T>(path: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await readFile(path, "utf8")) as T;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return fallback;
    throw err;
  }
}

const json = (value: unknown) => JSON.stringify(value, null, 2) + "\n";

/** Fetches, normalizes and validates one company. Throws if the source fails. */
async function fetchCompany(company: CompanyConfig, previous: Job[]): Promise<FetchResult> {
  const fetcher = fetchers[company.source];
  if (!fetcher) throw new Error(`unknown source "${company.source}"`);

  const raws = await fetcher.fetch(company, previous).catch((err: unknown) => {
    if (company.emptyOk && err instanceof Error && err.message.startsWith("HTTP 404 ")) return [];
    throw err;
  });
  const jobs: NormalizedJob[] = [];
  let invalid = 0;
  for (const raw of raws) {
    try {
      const job = NormalizedJobSchema.parse(fetcher.normalize(raw, company)) as NormalizedJob;
      // most feeds have no salary field, but US pay-transparency laws put one in the posting's text
      job.salary ??= salaryFromText(job.descriptionHtml);
      jobs.push(job);
    } catch (err) {
      invalid++;
      const issues = err instanceof z.ZodError ? z.prettifyError(err) : String(err);
      console.warn(`[${company.key}] skipping invalid job:\n${issues}`);
    }
  }
  if (company.maxJobs && raws.length >= company.maxJobs) {
    jobs.sort((a, b) => (b.postedAt ?? "").localeCompare(a.postedAt ?? ""));
    jobs.length = Math.min(jobs.length, company.maxJobs);
    return { fetched: raws.length, invalid, jobs, cap: company.maxJobs };
  }
  return { fetched: raws.length, invalid, jobs };
}

/** Returns why a fetch result should not replace yesterday's data, or undefined if it is fine. */
export function sanityCheck(result: FetchResult, previousOpen: number, emptyOk = false): string | undefined {
  if (result.fetched > 0 && result.invalid / result.fetched > MAX_INVALID_RATIO) {
    return `${result.invalid} of ${result.fetched} jobs failed validation`;
  }
  if (emptyOk && result.fetched === 0) return undefined;
  if (result.jobs.length === 0) return "source returned 0 valid jobs";
  if (result.jobs.length < previousOpen * MIN_KEEP_RATIO) {
    return `only ${result.jobs.length} valid jobs, down from ${previousOpen} open`;
  }
  return undefined;
}

export interface MergeOptions {
  /** the fetch stopped at maxJobs, so a missing job may only be older, not gone */
  capped?: boolean;
  /** the company's archived jobs, so one that comes back keeps its slug and firstSeenAt */
  archived?: ReadonlyMap<string, Pick<ArchivedJob, "slug" | "firstSeenAt">>;
}

/**
 * Applies today's fetch to yesterday's jobs:
 * - new ids get firstSeenAt and a slug; ids found in the archive come back
 *   with their old slug and firstSeenAt and are listed in `restored`;
 * - missing open jobs count a miss (`missedRuns`) and close only after
 *   CLOSE_AFTER_MISSES misses in a row; a job seen again starts over;
 * - reappearing closed jobs are reopened;
 * - jobs closed for longer than the retention window leave data/jobs and are
 *   returned in `archived`, for the caller to write to data/archive.
 * After a `capped` fetch, missing open jobs are kept as they were until a full
 * (`--all`) run checks them. `changes` lists the slugs whose pages changed
 * state, for search-engine pings.
 */
export function mergeJobs(previous: Job[], fetched: NormalizedJob[], now: string, options: MergeOptions = {}) {
  const { capped = false, archived = new Map() } = options;
  const prevById = new Map(previous.map((j) => [j.id, j]));
  const seen = new Set<string>();
  const merged: Job[] = [];
  const toArchive: Job[] = [];
  const restored: string[] = [];
  let added = 0;
  let closed = 0;
  const changes: JobChanges = { opened: [], closed: [], dropped: [] };

  for (const { originalId, ...job } of fetched) {
    if (seen.has(job.id)) continue;
    seen.add(job.id);
    const prev = prevById.get(job.id);
    const old = prev ?? archived.get(job.id);
    const slug = old?.slug ?? makeJobSlug(job.employer ?? job.company, job.title, originalId);
    if (!old) added++;
    if (!prev && old) restored.push(job.id);
    if (!prev || prev.closedAt) changes.opened.push(slug);
    merged.push({
      ...job,
      slug,
      firstSeenAt: old?.firstSeenAt ?? now,
      lastSeenAt: now,
    });
  }

  const cutoff = Date.parse(now) - CLOSED_RETENTION_DAYS * 24 * 60 * 60 * 1000;
  for (const prev of previous) {
    if (seen.has(prev.id)) continue;
    if (!prev.closedAt && capped) {
      merged.push(prev);
    } else if (!prev.closedAt) {
      const missedRuns = (prev.missedRuns ?? 0) + 1;
      if (missedRuns < CLOSE_AFTER_MISSES) {
        merged.push({ ...prev, missedRuns });
      } else {
        closed++;
        changes.closed.push(prev.slug);
        const { missedRuns: _, ...job } = prev;
        merged.push({ ...job, closedAt: now });
      }
    } else if (Date.parse(prev.closedAt) > cutoff) {
      merged.push(prev);
    } else {
      // the page goes (404), the record moves to data/archive
      changes.dropped.push(prev.slug);
      toArchive.push(prev);
    }
  }

  merged.sort((a, b) => a.id.localeCompare(b.id, "en", { numeric: true }));
  return { jobs: merged, added, closed, changes, archived: toArchive, restored };
}

/** Job pages whose state changed in a run: newly open (or reopened), closed (now noindex), dropped (now 404, moved to data/archive) */
export const JobChangesSchema = z.object({
  startedAt: z.string(),
  opened: z.array(z.string()),
  closed: z.array(z.string()),
  dropped: z.array(z.string()),
});
export type JobChanges = Omit<z.infer<typeof JobChangesSchema>, "startedAt">;

/** True if the jobs differ in anything other than lastSeenAt, which moves every run. */
export function jobsChanged(before: Job[], after: Job[]): boolean {
  const key = (jobs: Job[]) =>
    JSON.stringify(
      jobs.map(({ lastSeenAt: _, ...job }) =>
        Object.entries(job)
          // undefined fields vanish once written to JSON, so they must not count as a change
          .filter(([, value]) => value !== undefined)
          .sort(([a], [b]) => a.localeCompare(b)),
      ),
    );
  return key(before) !== key(after);
}

/**
 * Puts this run's counts into the history line for `date`. A rerun on the same
 * day adds its new and closed counts to the earlier run's; companies this run
 * skipped keep what the day already had.
 */
export function recordHistory(history: HistoryDay[], date: string, sources: SourceRun[], ran: Set<string>): HistoryDay[] {
  const today = history.find((d) => d.date === date)?.companies ?? {};
  const companies: HistoryDay["companies"] = {};
  for (const s of sources) {
    const prev = today[s.company];
    companies[s.company] = ran.has(s.company)
      ? { open: s.open, new: (prev?.new ?? 0) + s.new, closed: (prev?.closed ?? 0) + s.closed }
      : (prev ?? { open: s.open, new: 0, closed: 0 });
  }
  return [...history.filter((d) => d.date !== date), { date, companies }].sort((a, b) => a.date.localeCompare(b.date));
}

/** One day per line, so each daily commit is a one-line diff. */
const historyJson = (history: HistoryDay[]) => `[\n${history.map((d) => JSON.stringify(d)).join(",\n")}\n]\n`;

/** how often to list the companies still fetching */
const PROGRESS_EVERY_MS = 10_000;

const seconds = (since: number) => `${((Date.now() - since) / 1000).toFixed(1)}s`;

/**
 * The order to start companies in: the most jobs last time first, so the
 * slowest sources aren't left to start at the end behind the concurrency limit.
 */
export function fetchOrder(companies: CompanyConfig[], prevSources: Map<string, SourceRun>): CompanyConfig[] {
  const size = (c: CompanyConfig) => prevSources.get(c.key)?.fetched ?? 0;
  return [...companies].sort((a, b) => size(b) - size(a) || a.key.localeCompare(b.key));
}

/**
 * Runs `processOne` for every company, at most COMPANY_CONCURRENCY at once,
 * logging each one as it finishes and, every few seconds, the ones still
 * running with how many requests they have made. Plain lines, so it reads the
 * same in CI logs.
 */
async function fetchAllWithProgress(
  companies: CompanyConfig[],
  processOne: (company: CompanyConfig) => Promise<SourceRun>,
): Promise<void> {
  const start = Date.now();
  const running = new Map<string, { requests: number }>();
  let done = 0;
  console.log(`Fetching ${companies.length} companies, ${COMPANY_CONCURRENCY} at a time…`);

  const timer = setInterval(() => {
    const waiting = [...running].map(([key, s]) => `${key} (${s.requests} req)`).join(", ");
    console.log(`… ${done}/${companies.length} done after ${seconds(start)}, running: ${waiting}`);
  }, PROGRESS_EVERY_MS);

  try {
    await mapLimit(companies, COMPANY_CONCURRENCY, async (company) => {
      const stats = { requests: 0 };
      running.set(company.key, stats);
      try {
        const source = await requestStats.run(stats, () => processOne(company));
        done++;
        const outcome = source.status === "ok" ? `${source.fetched} jobs` : "fell back";
        console.log(`  [${done}/${companies.length}] ${company.key}: ${outcome}, ${stats.requests} req, ${seconds(start)}`);
      } finally {
        running.delete(company.key);
      }
    });
  } finally {
    clearInterval(timer);
    console.log(`Fetched all in ${seconds(start)}`);
  }
}

const statusKey = (s: SourceRun | undefined) => (s ? `${s.status}|${s.fallbackStreak}|${s.broken}` : "");

/** The companies a run fetches: the keys the arguments list, or every company, without the ones in --skip. */
export function selectCompanies<T extends { key: string }>(companies: T[], args: string[]): T[] {
  const only = new Set(args.filter((a) => !a.startsWith("--")));
  const skip = listArg(args, "skip");
  return companies.filter((c) => (only.size === 0 || only.has(c.key)) && !skip.has(c.key));
}

/** What fetching some companies gave, apart from their job and archive files. */
export const FetchedSchema = z.object({
  startedAt: z.iso.datetime({ offset: true }),
  changed: z.boolean(),
  sources: z.array(SourceRunSchema),
  changes: JobChangesSchema.omit({ startedAt: true }),
});
export type Fetched = z.infer<typeof FetchedSchema>;

/** One board's result (`--part`), as scripts/collect.ts reads it; `removed` holds paths relative to data/ */
export const PartSchema = FetchedSchema.extend({ removed: z.array(z.string()) });

/**
 * Commits the staged job files and copies them to `dir`/data, with the rest of
 * the result in `dir`/parts/<company>.json. The files every company shares
 * (data/runs, data/history) are left to scripts/collect.ts.
 */
export async function writePart(dir: string, dataDir: string, staged: StagedWrites, fetched: Fetched): Promise<void> {
  const { written, removed } = staged.paths();
  await staged.commit();
  for (const path of written) {
    const target = join(dir, "data", relative(dataDir, path));
    await mkdir(dirname(target), { recursive: true });
    await copyFile(path, target);
  }
  await mkdir(join(dir, "parts"), { recursive: true });
  const part: z.infer<typeof PartSchema> = { ...fetched, removed: removed.map((path) => relative(dataDir, path)) };
  await writeFile(join(dir, "parts", `${fetched.sources.map((s) => s.company).join("+")}.json`), json(part));
}

/** Writes the files all companies share, applies the staged writes, and sets the step output `changed`. */
export async function finishRun(dataDir: string, staged: StagedWrites, { startedAt, changed, sources: ran, changes }: Fetched): Promise<void> {
  const allCompanies = z.array(CompanyConfigSchema).parse(await readJson(join(dataDir, "companies.json"), []));
  const runFile = join(dataDir, "runs", "latest.json");
  const prevRun = RunSchema.safeParse(await readJson(runFile, null)).data;
  const sources = [...ran];
  const ranKeys = new Set(ran.map((s) => s.company));

  // a partial run keeps the last known status of the companies it skipped
  for (const prev of prevRun?.sources ?? []) {
    if (allCompanies.some((c) => c.key === prev.company) && !ranKeys.has(prev.company)) sources.push(prev);
  }
  sources.sort((a, b) => a.company.localeCompare(b.company));
  // companies finish in any order; sorted, the file doesn't change with timing
  const sorted = { opened: changes.opened.toSorted(), closed: changes.closed.toSorted(), dropped: changes.dropped.toSorted() };

  // companies that fell back or didn't run keep their time, like their files
  const seen: Seen = { ...(await readSeen(dataDir)) };
  for (const s of ran) if (s.status === "ok") seen[s.company] = startedAt;

  const run: Run = { startedAt, finishedAt: new Date().toISOString(), sources };
  await staged.write(runFile, json(run));
  await staged.write(seenFile(dataDir), seenJson(seen));
  // read by scripts/ping.ts once this run is deployed
  await staged.write(join(dataDir, "runs", "changes.json"), json({ startedAt, ...sorted }));

  const historyFile = join(dataDir, "runs", "history.json");
  const history = z.array(HistoryDaySchema).parse(await readJson(historyFile, []));
  await staged.write(historyFile, historyJson(recordHistory(history, startedAt.slice(0, 10), sources, ranKeys)));
  await staged.commit();

  // derived from the committed jobs; a crash here loses only today's snapshot, which a rerun writes
  await writeSnapshot(await readAllJobs(dataDir), startedAt.slice(0, 10), dataDir);

  const fallbacks = sources.filter((s) => s.status === "fallback");
  if (fallbacks.length) console.error(`${fallbacks.length} source(s) fell back: ${fallbacks.map((s) => s.company).join(", ")}`);
  console.log(`Data changed: ${changed ? "yes" : "no"}`);
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `changed=${changed}\n`);
}

/** The source line of a company that kept its previous files. */
export function fallbackSource(
  company: Pick<CompanyConfig, "key" | "source">,
  prev: SourceRun | undefined,
  reason: string | undefined,
  counts: { fetched: number; invalid: number; open: number },
): SourceRun {
  const fallbackStreak = (prev?.fallbackStreak ?? 0) + 1;
  return {
    company: company.key,
    source: company.source,
    status: "fallback",
    reason,
    ...counts,
    new: 0,
    closed: 0,
    fallbackStreak,
    broken: fallbackStreak >= BROKEN_AFTER,
  };
}

async function main() {
  const args = process.argv.slice(2);
  // the jobs of one workflow run share a start time, so their results combine into one run
  const [startedAt = new Date().toISOString()] = listArg(args, "started-at");
  const [partDir] = listArg(args, "part");
  const all = args.includes("--all");
  const allCompanies = z.array(CompanyConfigSchema).parse(await readJson(join(DATA_DIR, "companies.json"), []));
  const companies = selectCompanies(allCompanies, args);

  const leftovers = await clearStaged(DATA_DIR);
  if (leftovers.length) console.warn(`Removed ${leftovers.length} staged file(s) left by a run that didn't finish`);

  const runFile = join(DATA_DIR, "runs", "latest.json");
  const prevRun = RunSchema.safeParse(await readJson(runFile, null)).data;
  const prevSources = new Map(prevRun?.sources.map((s) => [s.company, s]));
  const seen = await readSeen(DATA_DIR);
  const staged = new StagedWrites();

  const sources: SourceRun[] = [];
  const changes: JobChanges = { opened: [], closed: [], dropped: [] };
  let changed = false;

  /** Fetches one company and stages its files, so its jobs can leave memory before the run ends. */
  async function processCompany(company: CompanyConfig): Promise<SourceRun> {
    const previous = await readCompanyJobs(DATA_DIR, company, seen);
    const previousOpen = previous.filter((j) => !j.closedAt).length;
    const prevSource = prevSources.get(company.key);

    let result: FetchResult | undefined;
    let reason: string | undefined;
    try {
      result = await fetchCompany(all ? { ...company, maxJobs: undefined } : company, previous);
      reason = sanityCheck(result, Math.min(previousOpen, result.cap ?? Infinity), company.emptyOk);
    } catch (err) {
      reason = `fetch failed: ${err instanceof Error ? err.message : String(err)}`;
    }

    let source: SourceRun;
    if (reason || !result) {
      // keep yesterday's files untouched
      const counts = { fetched: result?.fetched ?? 0, invalid: result?.invalid ?? 0, open: previousOpen };
      source = fallbackSource(company, prevSource, reason, counts);
      console.error(`[${company.key}] FALLBACK (${source.fallbackStreak} in a row): ${reason}`);
    } else {
      const archived = new Map((await readCompanyArchive(DATA_DIR, company.key)).map((j) => [j.id, j]));
      const merge = mergeJobs(previous, result.jobs, startedAt, { capped: result.cap !== undefined, archived });
      const { jobs, added, closed } = merge;
      await writeCompanyJobs(DATA_DIR, company, jobs, startedAt, staged);
      const toArchive = merge.archived.map((j) => toArchived(j, startedAt));
      await updateArchive(DATA_DIR, company.key, toArchive, merge.restored, staged);
      for (const kind of ["opened", "closed", "dropped"] as const) changes[kind].push(...merge.changes[kind]);
      if (jobsChanged(previous, jobs)) changed = true;
      source = {
        company: company.key,
        source: company.source,
        status: "ok",
        fetched: result.fetched,
        invalid: result.invalid,
        open: jobs.filter((j) => !j.closedAt).length,
        new: added,
        closed,
        fallbackStreak: 0,
        broken: false,
      };
      console.log(
        `[${company.key}] ${source.fetched} fetched, ${source.invalid} invalid, ` +
          `${source.open} open, +${added} new, -${closed} closed`,
      );
    }

    // a status change must be committed so fallback streaks survive to the next run
    if (statusKey(source) !== statusKey(prevSource)) changed = true;
    sources.push(source);
    return source;
  }

  await fetchAllWithProgress(fetchOrder(companies, prevSources), processCompany);

  if (partDir) {
    await writePart(partDir, DATA_DIR, staged, { startedAt, changed, sources, changes });
    console.log(`Wrote ${sources.map((s) => s.company).join(", ")} to ${partDir}`);
    return;
  }
  await finishRun(DATA_DIR, staged, { startedAt, changed, sources, changes });
}

if (import.meta.main) await main();
