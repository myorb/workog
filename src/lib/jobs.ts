/**
 * The only module pages read job data through, so moving from JSON files to a
 * database changes only this file and ./job-files.ts, which reads data/jobs.
 */
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { dropBoardDuplicates } from "./board-duplicates.ts";
import { type EmploymentType, employmentTypeOf } from "./employment.ts";
import { readAllJobs } from "./job-files.ts";
import { LEADERSHIP_CATEGORIES, slugify } from "./normalize.ts";
import { placesOf } from "./places.ts";
import { isMedicine, type MedicinePlace, medicinePlaceOf } from "./medicine.ts";
import { type HospitalIndex, hospitalSlugOf, indexHospitals } from "./hospitals.ts";
import { technologiesOf } from "./technologies.ts";
import { isMarketing } from "./marketing.ts";
import { type CompanyConfig, CompanyConfigSchema, type HistoryDay, HistoryDaySchema, type Job, type MedicineSnapshot, MedicineSnapshotSchema, type Run, RunSchema, type Snapshot, SnapshotSchema } from "./schema.ts";

const DATA_DIR = join(process.cwd(), "data");
const DAY_MS = 24 * 60 * 60 * 1000;

let jobsCache: Promise<Job[]> | undefined;
let companiesCache: Promise<CompanyConfig[]> | undefined;
let runCache: Promise<Run | undefined> | undefined;
let historyCache: Promise<HistoryDay[]> | undefined;
let snapshotsCache: Promise<Snapshot[]> | undefined;
let medicineSnapshotsCache: Promise<MedicineSnapshot[]> | undefined;

async function loadJobs(): Promise<Job[]> {
  newCutoffMs = await getNewCutoff();
  // the same practice job can come from several Bavarian boards; show it once
  return dropBoardDuplicates(await readAllJobs(DATA_DIR)).sort(byNewest);
}

/** Set when the jobs load, so counting them can tell new jobs without awaiting */
let newCutoffMs = Infinity;

/** Whether a job was first seen within 24 hours of the latest run (see getNewCutoff); false until the jobs have loaded */
export const isNewJob = (job: Pick<Job, "firstSeenAt">) => Date.parse(job.firstSeenAt) > newCutoffMs;

/** Whether a job closed within 24 hours of the latest run; false until the jobs have loaded */
export const isGoneJob = (job: Pick<Job, "closedAt">) => !!job.closedAt && Date.parse(job.closedAt) > newCutoffMs;

const goneOf = new WeakMap<readonly Job[], Job[]>();

/**
 * The jobs closed today that `jobs` would still list had they stayed open. Set
 * on the lists getOpenJobs(), getJobsWhere() and the other getters here
 * return; empty for any other list, such as one a page filtered itself.
 */
export const goneToday = (jobs: readonly Job[]): Job[] => goneOf.get(jobs) ?? [];

function withGone(jobs: Job[], gone: Job[]): Job[] {
  goneOf.set(jobs, gone);
  return jobs;
}

const bump = (map: Map<string, number>, key: string) => map.set(key, (map.get(key) ?? 0) + 1);

/**
 * Open jobs per key, plus how many of them are new today in `fresh` and how
 * many jobs closed today in `gone`. A plain Map to everything that reads
 * counts; link builders show `fresh` as "+N" and `gone` as "−N".
 */
export class Tally extends Map<string, number> {
  readonly fresh = new Map<string, number>();
  readonly gone = new Map<string, number>();
  /** count an open job */
  add(key: string | undefined, job: Pick<Job, "firstSeenAt">): void {
    if (!key) return;
    bump(this, key);
    if (isNewJob(job)) bump(this.fresh, key);
  }
  /** count a job closed today */
  drop(key: string | undefined): void {
    if (key) bump(this.gone, key);
  }
}

/** Newest first by first-seen date, then by posted date, then title, then id so the order never depends on how files are split. */
function byNewest(a: Job, b: Job): number {
  return (
    b.firstSeenAt.localeCompare(a.firstSeenAt) ||
    (b.postedAt ?? "").localeCompare(a.postedAt ?? "") ||
    a.title.localeCompare(b.title) ||
    a.id.localeCompare(b.id, "en", { numeric: true })
  );
}

export function getAllJobs(): Promise<Job[]> {
  return (jobsCache ??= loadJobs());
}

let openJobsCache: Promise<Job[]> | undefined;
let openMedicineJobsCache: Promise<Job[]> | undefined;

/**
 * Open tech jobs: every browse page outside /medicine reads these, so medical jobs never show up there.
 * Computed once per build and shared by every page, so callers must not sort or splice it in place.
 */
export function getOpenJobs(): Promise<Job[]> {
  return (openJobsCache ??= getAllJobs().then((jobs) =>
    withGone(
      jobs.filter((j) => !j.closedAt && !isMedicine(j)),
      jobs.filter((j) => isGoneJob(j) && !isMedicine(j)),
    ),
  ));
}

/** Open medical jobs, for the /medicine pages; shared like getOpenJobs(), so don't mutate it. */
export function getOpenMedicineJobs(): Promise<Job[]> {
  return (openMedicineJobsCache ??= getAllJobs().then((jobs) =>
    withGone(
      jobs.filter((j) => !j.closedAt && isMedicine(j)),
      jobs.filter((j) => isGoneJob(j) && isMedicine(j)),
    ),
  ));
}

/** Lists of jobs keyed by "<field>:<value>", each in the order of the list it was built from */
type JobIndex = Map<string, Job[]>;

function indexJobs(jobs: Job[], keysOf: (job: Job) => Iterable<string>): JobIndex {
  const index: JobIndex = new Map();
  for (const job of jobs) {
    for (const key of keysOf(job)) {
      const list = index.get(key);
      if (list) list.push(job);
      else index.set(key, [job]);
    }
  }
  return index;
}

/**
 * The shortest list a filter's fields pick from the index, so a hub page scans
 * only the jobs that can match instead of every open job; undefined when the
 * filter sets no field.
 */
function candidates(index: JobIndex, keys: (string | undefined)[]): Job[] | undefined {
  let best: Job[] | undefined;
  for (const key of keys) {
    if (key === undefined) continue;
    const list = index.get(key) ?? [];
    if (!best || list.length < best.length) best = list;
  }
  return best;
}

const key = (field: string, value: string | boolean | undefined) => (value === undefined || value === "" ? undefined : `${field}:${value}`);

export interface MedicineFilter {
  specialty?: string;
  level?: string;
  country?: string;
  state?: string;
  city?: string;
}

const medicinePlaces = new Map<string, MedicinePlace>();

/** Country, state and city of a medical job, computed once per build. */
export function medicinePlace(job: Job): MedicinePlace {
  let place = medicinePlaces.get(job.id);
  if (!place) medicinePlaces.set(job.id, (place = medicinePlaceOf(job)));
  return place;
}

export function matchesMedicine(job: Job, filter: MedicineFilter): boolean {
  const place = medicinePlace(job);
  return (
    (!filter.specialty || job.specialty === filter.specialty) &&
    (!filter.level || job.level === filter.level) &&
    (!filter.country || place.country === filter.country) &&
    (!filter.state || place.state === filter.state) &&
    (!filter.city || place.city?.slug === filter.city)
  );
}

let medicineIndexCache: Promise<JobIndex> | undefined;

const getMedicineIndex = () =>
  (medicineIndexCache ??= getOpenMedicineJobs().then((jobs) =>
    indexJobs(jobs, (job) => {
      const { country, state, city } = medicinePlace(job);
      return [key("specialty", job.specialty), key("level", job.level), key("country", country), key("state", state), key("city", city?.slug)].filter(
        (k) => k !== undefined,
      );
    }),
  ));

/** Open medical jobs matching the filter, newest first */
export async function getMedicineJobsWhere(filter: MedicineFilter): Promise<Job[]> {
  const pool =
    candidates(await getMedicineIndex(), [
      key("specialty", filter.specialty),
      key("level", filter.level),
      key("country", filter.country),
      key("state", filter.state),
      key("city", filter.city),
    ]) ??
    (await getOpenMedicineJobs());
  const gone = goneToday(await getOpenMedicineJobs()).filter((j) => matchesMedicine(j, filter));
  return withGone(pool.filter((j) => matchesMedicine(j, filter)), gone);
}

export interface MedicineCounts {
  specialties: Tally;
  levels: Tally;
  countries: Tally;
  states: Tally;
  /** keyed by "area/city" (see Area), with the city's display name */
  cities: Map<string, MedicineCity>;
  /** keyed by "specialty/area", where the area is a state or any country (Germany too), for the specialty-in-place pages */
  specialtyAreas: Tally;
  /** keyed by "specialty/area/city"; only cities with a page of their own get a specialty page (see specialtyCityKeys) */
  specialtyCities: Tally;
}

export interface MedicineCity {
  /** the state, or the country outside Germany */
  area: string;
  slug: string;
  name: string;
  count: number;
  /** of count, the jobs new today */
  fresh: number;
  /** jobs closed today, not in count */
  gone: number;
}

/** Open medical jobs per specialty, level, country, state and city, for linking only to pages that have jobs. */
export function countMedicine(jobs: Job[]): MedicineCounts {
  const counts: MedicineCounts = { specialties: new Tally(), levels: new Tally(), countries: new Tally(), states: new Tally(), cities: new Map(), specialtyAreas: new Tally(), specialtyCities: new Tally() };
  for (const job of jobs) {
    const add = (tally: Tally, key: string | undefined) => tally.add(key, job);
    add(counts.specialties, job.specialty);
    add(counts.levels, job.level);
    const { country, state, area, city } = medicinePlace(job);
    add(counts.countries, country);
    add(counts.states, state);
    if (job.specialty) {
      if (country) add(counts.specialtyAreas, `${job.specialty}/${country}`);
      if (state) add(counts.specialtyAreas, `${job.specialty}/${state}`);
    }
    if (area && city) {
      const key = `${area}/${city.slug}`;
      const entry = counts.cities.get(key) ?? { area, slug: city.slug, name: city.name, count: 0, fresh: 0, gone: 0 };
      entry.count++;
      if (isNewJob(job)) entry.fresh++;
      counts.cities.set(key, entry);
      if (job.specialty) add(counts.specialtyCities, `${job.specialty}/${key}`);
    }
  }
  for (const job of goneToday(jobs)) {
    counts.specialties.drop(job.specialty);
    counts.levels.drop(job.level);
    const { country, state, area, city } = medicinePlace(job);
    counts.countries.drop(country);
    counts.states.drop(state);
    if (job.specialty) {
      if (country) counts.specialtyAreas.drop(`${job.specialty}/${country}`);
      if (state) counts.specialtyAreas.drop(`${job.specialty}/${state}`);
    }
    if (area && city) {
      const key = `${area}/${city.slug}`;
      // only cities with open jobs get an entry
      const entry = counts.cities.get(key);
      if (entry) entry.gone++;
      if (job.specialty) counts.specialtyCities.drop(`${job.specialty}/${key}`);
    }
  }
  return counts;
}

let medicineCountsCache: Promise<MedicineCounts> | undefined;

/** countMedicine() over all open medical jobs, once per build */
export const getMedicineCounts = () => (medicineCountsCache ??= getOpenMedicineJobs().then(countMedicine));

export async function getJobBySlug(slug: string): Promise<Job | undefined> {
  return (await getAllJobs()).find((j) => j.slug === slug);
}

let companyJobsCache: Promise<JobIndex> | undefined;

export async function getJobsByCompany(company: string): Promise<Job[]> {
  const index = await (companyJobsCache ??= getOpenJobs().then((jobs) => indexJobs(jobs, (job) => [job.company])));
  return withGone([...(index.get(company) ?? [])], goneToday(await getOpenJobs()).filter((j) => j.company === company));
}

export async function getJobsByLocation(location: string): Promise<Job[]> {
  return (await getOpenJobs()).filter((j) => j.locations.some((l) => slugify(l) === location));
}

export interface JobFilter {
  /** a company's key */
  company?: string;
  country?: string;
  city?: string;
  technology?: string;
  employment?: EmploymentType;
  remote?: boolean;
  /** management and C-level roles */
  management?: boolean;
  /** C-level roles only, a subset of management */
  executive?: boolean;
  /** marketing and communications roles, leaders included */
  marketing?: boolean;
}

/** Management and C-level roles, as categorize() files them from the title. */
export const isManagement = (job: Pick<Job, "category">) => LEADERSHIP_CATEGORIES.has(job.category ?? "");

/** C-level roles: chief officers, presidents, managing directors and founders. */
export const isExecutive = (job: Pick<Job, "category">) => job.category === "executive";

interface JobTags {
  countries: Set<string>;
  cities: Set<string>;
  technologies: Set<string>;
  /** always exactly one type */
  employment: Set<EmploymentType>;
}

const tagsCache = new Map<string, JobTags>();

/** Countries, cities, technologies and employment type a job matches, computed once per build. */
export function tagsOf(job: Job): JobTags {
  let tags = tagsCache.get(job.id);
  if (!tags) {
    tags = { ...placesOf(job.locations), technologies: technologiesOf(job), employment: new Set([employmentTypeOf(job)]) };
    tagsCache.set(job.id, tags);
  }
  return tags;
}

export function matches(job: Job, filter: JobFilter): boolean {
  const tags = tagsOf(job);
  return (
    (!filter.company || job.company === filter.company) &&
    (!filter.country || tags.countries.has(filter.country)) &&
    (!filter.city || tags.cities.has(filter.city)) &&
    (!filter.technology || tags.technologies.has(filter.technology)) &&
    (!filter.employment || tags.employment.has(filter.employment)) &&
    (filter.remote === undefined || job.remote === filter.remote) &&
    (filter.management === undefined || isManagement(job) === filter.management) &&
    (filter.executive === undefined || isExecutive(job) === filter.executive) &&
    (filter.marketing === undefined || isMarketing(job) === filter.marketing)
  );
}

let tagIndexCache: Promise<JobIndex> | undefined;

const getTagIndex = () =>
  (tagIndexCache ??= getOpenJobs().then((jobs) =>
    indexJobs(jobs, (job) => {
      const tags = tagsOf(job);
      return [
        `company:${job.company}`,
        ...[...tags.countries].map((s) => `country:${s}`),
        ...[...tags.cities].map((s) => `city:${s}`),
        ...[...tags.technologies].map((s) => `technology:${s}`),
        ...[...tags.employment].map((s) => `employment:${s}`),
        `remote:${job.remote}`,
        `management:${isManagement(job)}`,
        `executive:${isExecutive(job)}`,
        `marketing:${isMarketing(job)}`,
      ];
    }),
  ));

/** Open tech jobs matching the filter, newest first */
export async function getJobsWhere(filter: JobFilter): Promise<Job[]> {
  const pool =
    candidates(await getTagIndex(), [
      key("company", filter.company),
      key("country", filter.country),
      key("city", filter.city),
      key("technology", filter.technology),
      key("employment", filter.employment),
      key("remote", filter.remote),
      key("management", filter.management),
      key("executive", filter.executive),
      key("marketing", filter.marketing),
    ]) ?? (await getOpenJobs());
  const gone = goneToday(await getOpenJobs()).filter((j) => matches(j, filter));
  return withGone(pool.filter((j) => matches(j, filter)), gone);
}

/** Open-job counts per tag, for linking only to pages that have jobs. */
export async function countTags(jobs?: Job[]): Promise<Record<keyof JobTags, Tally>> {
  const counts = { countries: new Tally(), cities: new Tally(), technologies: new Tally(), employment: new Tally() };
  const list = jobs ?? (await getOpenJobs());
  for (const job of list) {
    const tags = tagsOf(job);
    for (const key of ["countries", "cities", "technologies", "employment"] as const) {
      for (const slug of tags[key]) counts[key].add(slug, job);
    }
  }
  for (const job of goneToday(list)) {
    const tags = tagsOf(job);
    for (const key of ["countries", "cities", "technologies", "employment"] as const) {
      for (const slug of tags[key]) counts[key].drop(slug);
    }
  }
  return counts;
}

let tagCountsCache: ReturnType<typeof countTags> | undefined;

/** countTags() over all open jobs, computed once per build for pages that link by count */
export const getTagCounts = () => (tagCountsCache ??= countTags());

let companyCountsCache: Promise<Tally> | undefined;

/** Open jobs per company key */
export const getCompanyCounts = () =>
  (companyCountsCache ??= getOpenJobs().then((jobs) => {
    const counts = new Tally();
    for (const job of jobs) counts.add(job.company, job);
    for (const job of goneToday(jobs)) counts.drop(job.company);
    return counts;
  }));

let remoteCountCache: Promise<number> | undefined;

export const getRemoteCount = () => (remoteCountCache ??= getOpenJobs().then((jobs) => jobs.filter((j) => j.remote).length));

export async function getJobsByCategory(category: string): Promise<Job[]> {
  return (await getOpenJobs()).filter((j) => j.category === category);
}

/** Jobs first seen after this moment (24 hours before the latest run) count as new today */
export async function getNewCutoff(): Promise<number> {
  const run = await getLatestRun();
  return (run ? Date.parse(run.startedAt) : Date.now()) - DAY_MS;
}

/** Open jobs first seen within 24 hours of the latest run. */
export async function getNewJobs(): Promise<Job[]> {
  const cutoff = await getNewCutoff();
  return (await getOpenJobs()).filter((j) => Date.parse(j.firstSeenAt) > cutoff);
}

/** Open medical jobs first seen within 24 hours of the latest run. */
export async function getNewMedicineJobs(): Promise<Job[]> {
  const cutoff = await getNewCutoff();
  return (await getOpenMedicineJobs()).filter((j) => Date.parse(j.firstSeenAt) > cutoff);
}

/** Every source in data/companies.json, medical ones included */
export function getAllCompanies(): Promise<CompanyConfig[]> {
  return (companiesCache ??= readFile(join(DATA_DIR, "companies.json"), "utf8").then((s) =>
    z.array(CompanyConfigSchema).parse(JSON.parse(s)),
  ));
}

/** Tech companies and boards; medical-job sources have no company pages */
export async function getCompanies(): Promise<CompanyConfig[]> {
  return (await getAllCompanies()).filter((c) => !c.sector);
}

export async function getCompany(key: string): Promise<CompanyConfig | undefined> {
  return (await getAllCompanies()).find((c) => c.key === key);
}

let hospitalIndexCache: Promise<HospitalIndex> | undefined;

/** Employers and hospital groups of the open medical jobs, once per build */
export const getHospitalIndex = () =>
  (hospitalIndexCache ??= Promise.all([getOpenMedicineJobs(), getAllCompanies()]).then(([jobs, companies]) =>
    indexHospitals(jobs, new Map(companies.filter((c) => c.group).map((c) => [c.key, c.name]))),
  ));

/** Open medical jobs of one hospital's page: a group's whole feed, or one employer's jobs. */
export async function getHospitalJobs(slug: string): Promise<Job[]> {
  const [jobs, index] = await Promise.all([getOpenMedicineJobs(), getHospitalIndex()]);
  const onPage = index.groups.some((g) => g.slug === slug) ? (j: Job) => j.company === slug : (j: Job) => hospitalSlugOf(index, j.employer) === slug;
  return withGone(jobs.filter(onPage), goneToday(jobs).filter(onPage));
}

/** Keys of the medical-job sources, which the tech analytics leave out */
const medicineCompanyKeys = async () => new Set((await getAllCompanies()).filter((c) => c.sector === "medicine").map((c) => c.key));

export function getLatestRun(): Promise<Run | undefined> {
  return (runCache ??= readFile(join(DATA_DIR, "runs", "latest.json"), "utf8")
    .then((s) => RunSchema.parse(JSON.parse(s)))
    .catch(() => undefined));
}

/** Per-company counts by day, oldest first; days without a commit are missing. */
export function getHistory(): Promise<HistoryDay[]> {
  return (historyCache ??= readFile(join(DATA_DIR, "runs", "history.json"), "utf8")
    .then((s) => z.array(HistoryDaySchema).parse(JSON.parse(s)))
    .catch(() => [] as HistoryDay[])
    .then(async (days) => {
      const medicine = await medicineCompanyKeys();
      return days.map((d) => ({ ...d, companies: Object.fromEntries(Object.entries(d.companies).filter(([key]) => !medicine.has(key))) }));
    }));
}

async function loadSnapshots<T>(dir: string, schema: z.ZodType<T>): Promise<T[]> {
  const files = (await readdir(dir).catch(() => [])).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
  return Promise.all(files.map(async (f) => schema.parse(JSON.parse(await readFile(join(dir, f), "utf8")))));
}

/** Daily snapshots of open jobs, oldest first; days without a commit are missing. */
export function getSnapshots(): Promise<Snapshot[]> {
  return (snapshotsCache ??= loadSnapshots(join(DATA_DIR, "history"), SnapshotSchema));
}

/** Daily snapshots of open medical jobs, oldest first; days without a commit are missing. */
export function getMedicineSnapshots(): Promise<MedicineSnapshot[]> {
  return (medicineSnapshotsCache ??= loadSnapshots(join(DATA_DIR, "history", "medicine"), MedicineSnapshotSchema));
}
