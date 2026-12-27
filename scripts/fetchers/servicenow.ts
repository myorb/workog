import { categorize, isRemote, sanitizeDescription, toIso } from "../../src/lib/normalize.ts";
import type { Job } from "../../src/lib/schema.ts";
import { getText, mapLimit } from "./http.ts";
import { parsePosting, type Posting, postingAddresses } from "./jobposting.ts";
import type { Fetcher } from "./types.ts";

/**
 * ServiceNow's careers site, careers.servicenow.com. ServiceNow moved from
 * SmartRecruiters to an Avature portal in December 2026, which has no public
 * job list; its own site has every job in the sitemap and as JobPosting markup.
 */
interface ListedJob {
  /** "jbr0006398" */
  id: string;
  url: string;
  lastmod?: string;
}

interface RawJob extends ListedJob {
  posting?: Posting;
  /** the stored job, when its page hasn't changed since */
  previous?: Job;
}

/** 3 at a time ran into rate limits when every page was new */
const CONCURRENCY = 2;
/** after this many pages fail in a row the site is refusing us, so stop asking */
const MAX_FAILURES_IN_A_ROW = 10;

/** The job pages in the sitemap. */
export function parseSitemap(xml: string): ListedJob[] {
  const jobs = new Map<string, ListedJob>();
  for (const [, entry] of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const url = entry!.match(/<loc>\s*(https:\/\/[^<\s]+)\s*<\/loc>/)?.[1];
    const id = url?.match(/\/jobs\/([a-z]*\d+)\//i)?.[1]?.toLowerCase();
    if (url && id) jobs.set(id, { id, url, lastmod: entry!.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1] });
  }
  return [...jobs.values()];
}

/** "Santa Clara, California, United States" */
const locationsOf = (posting: Posting) => [
  ...new Set(
    postingAddresses(posting)
      .map((a) => [a.addressLocality, a.addressRegion, a.addressCountry?.replace(/^United States of America$/, "United States")].filter(Boolean).join(", "))
      .filter(Boolean),
  ),
];

export const servicenow: Fetcher<RawJob> = {
  name: "servicenow",

  /** Reads the pages of new and changed jobs; the others keep what is stored. */
  async fetch(company, previous) {
    const known = new Map(previous.filter((j) => j.descriptionHtml).map((j) => [j.id, j]));
    const listed = parseSitemap(await getText("https://careers.servicenow.com/sitemap.xml", "application/xml"));
    let failures = 0;
    const jobs = await mapLimit(listed, CONCURRENCY, async (job): Promise<RawJob | undefined> => {
      const stored = known.get(`servicenow:${job.id}`);
      if (stored && !(job.lastmod && Date.parse(job.lastmod) > Date.parse(stored.lastSeenAt))) return { ...job, previous: stored };
      if (failures >= MAX_FAILURES_IN_A_ROW) return stored && { ...job, previous: stored };
      try {
        const posting = parsePosting(await getText(job.url));
        if (!posting) throw new Error("no JobPosting markup");
        failures = 0;
        return { ...job, posting };
      } catch (err) {
        // a new job is left out until a run can read its page
        failures++;
        console.warn(`[${company.key}] no page for ${job.id}: ${err instanceof Error ? err.message : err}`);
        return stored && { ...job, previous: stored };
      }
    });
    return jobs.filter((j) => j !== undefined);
  },

  normalize({ id, url, posting, previous }, company) {
    const title = posting?.title?.trim() ?? previous?.title ?? "";
    const locations = posting ? locationsOf(posting) : (previous?.locations ?? []);
    const department = posting ? posting.industry : previous?.department;
    return {
      id: `servicenow:${id}`,
      originalId: id,
      company: company.key,
      title,
      locations,
      remote: posting ? posting.jobLocationType === "TELECOMMUTE" || isRemote(title, ...locations) : (previous?.remote ?? false),
      department,
      category: categorize(title, department),
      descriptionHtml: posting ? sanitizeDescription(posting.description ?? "") : (previous?.descriptionHtml ?? ""),
      applyUrl: url,
      postedAt: posting ? toIso(posting.datePosted) : previous?.postedAt,
      source: "servicenow",
    };
  },
};
