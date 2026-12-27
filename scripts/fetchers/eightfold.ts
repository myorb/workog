import type { CompanyConfig, Job } from "../../src/lib/schema.ts";
import { categorize, isRemote, sanitizeDescription } from "../../src/lib/normalize.ts";
import { getJson, mapLimit } from "./http.ts";
import type { Fetcher } from "./types.ts";

/** Shape of a position from an Eightfold careers site's public API (Netflix). */
interface EightfoldJob {
  id: number;
  name: string;
  /** "Berlin,Germany" */
  locations: string[];
  department?: string;
  /** seconds since the epoch */
  t_create?: number;
  t_update?: number;
  /** "onsite", "remote" or "hybrid" */
  work_location_option?: string;
  /** empty in search results, filled in by the position endpoint */
  job_description: string;
  canonicalPositionUrl: string;
}

/** `previous`: the stored job, when it hasn't changed since */
type RawJob = EightfoldJob & { previous?: Job };

/** after this many position calls fail in a row the site is refusing us, so stop asking */
const MAX_FAILURES_IN_A_ROW = 3;

/** the API ignores bigger page sizes */
const PAGE_SIZE = 10;

/** "https://explore.jobs.netflix.net/careers?domain=netflix.com" → its origin and domain. */
function site(company: CompanyConfig): { origin: string; domain: string } {
  if (!company.careersUrl) throw new Error(`${company.key}: eightfold source needs careersUrl`);
  const url = new URL(company.careersUrl);
  const domain = url.searchParams.get("domain");
  if (!domain) throw new Error(`${company.key}: careersUrl needs a ?domain= parameter`);
  return { origin: url.origin, domain };
}

export const eightfold: Fetcher<RawJob> = {
  name: "eightfold",

  /**
   * Lists every position, then reads the text of new and changed ones only:
   * the site starts refusing (429, then 403) after a few hundred calls.
   */
  async fetch(company, previous) {
    const { origin, domain } = site(company);
    const api = `${origin}/api/apply/v2/jobs`;
    const list = (start: number) =>
      getJson<{ count: number; positions: EightfoldJob[] }>(`${api}?domain=${domain}&start=${start}&num=${PAGE_SIZE}`);
    const first = await list(0);
    const starts = Array.from({ length: Math.ceil(first.count / PAGE_SIZE) - 1 }, (_, i) => (i + 1) * PAGE_SIZE);
    const rest = await mapLimit(starts, 2, async (start) => (await list(start)).positions);
    const listed = [...new Map([first.positions, ...rest].flat().map((p) => [p.id, p])).values()];
    const known = new Map(previous.filter((j) => j.descriptionHtml).map((j) => [j.id, j]));
    let failures = 0;
    const jobs = await mapLimit(listed, 2, async (job): Promise<RawJob | undefined> => {
      const stored = known.get(`eightfold:${job.id}`);
      const unread = stored && { ...job, previous: stored };
      if (unread && (job.t_update ?? 0) * 1000 <= Date.parse(stored.lastSeenAt)) return unread;
      if (failures >= MAX_FAILURES_IN_A_ROW) return unread;
      try {
        const detail = await getJson<EightfoldJob>(`${api}/${job.id}?domain=${domain}`);
        failures = 0;
        return detail;
      } catch (err) {
        // a new job is left out until a run can read its text
        failures++;
        console.warn(`[${company.key}] no details for ${job.id}: ${err instanceof Error ? err.message : err}`);
        return unread;
      }
    });
    return jobs.filter((j) => j !== undefined);
  },

  normalize(raw, company) {
    const locations = [...new Set(raw.locations.map((l) => l.replace(/\s*,\s*/g, ", ")))];
    return {
      id: `eightfold:${raw.id}`,
      originalId: String(raw.id),
      company: company.key,
      title: raw.name.trim(),
      locations,
      remote: raw.work_location_option === "remote" || isRemote(raw.name, ...locations),
      department: raw.department || undefined,
      category: categorize(raw.name, raw.department),
      descriptionHtml: raw.previous?.descriptionHtml ?? sanitizeDescription(raw.job_description ?? ""),
      applyUrl: raw.canonicalPositionUrl,
      postedAt: raw.t_create ? new Date(raw.t_create * 1000).toISOString() : undefined,
      source: "eightfold",
    };
  },
};
