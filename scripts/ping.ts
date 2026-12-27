/**
 * Tells search engines which job pages changed in the last run, once the site
 * built from it is live. Reads data/runs/changes.json written by fetch.ts.
 *
 *   bun scripts/ping.ts             # wait for the deploy, then ping
 *   bun scripts/ping.ts --no-wait   # ping now
 *   bun scripts/ping.ts google      # one task: wait, sitemap, google or indexnow
 *
 * - IndexNow (Bing, Yandex, Seznam, Naver): every opened, closed and dropped job.
 *   The key is public by design and served from public/<key>.txt.
 * - Google Indexing API, which accepts pages with JobPosting markup: opened and
 *   closed jobs as URL_UPDATED (closed pages are noindex now), dropped ones as
 *   URL_DELETED. Needs GOOGLE_INDEXING_KEY, a service account's JSON key; the
 *   service account must be an owner of the site in Search Console. The default
 *   quota is 200 URLs a day, so new jobs go first and the rest are skipped.
 * - The sitemap: checked for the new jobs and submitted to Google again. Uses the
 *   same key; the Search Console API must be enabled in its Google Cloud project.
 *
 * A failed ping is logged and never fails the process: search engines still
 * find the changes through the sitemap.
 */
import { createSign } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { JobChangesSchema } from "./fetch.ts";

const DATA_DIR = join(import.meta.dirname, "..", "data");
const SITE = process.env.SITE_URL || "https://workog.com";
export const INDEXNOW_KEY = "bf6f1d24d876292da4961a3ae984ea98";
const GOOGLE_DAILY_QUOTA = 200;
/** App Platform takes about 20 minutes to build and deploy the site */
const DEPLOY_TIMEOUT_MS = 60 * 60 * 1000;
const POLL_MS = 10 * 60 * 1000;

type Changes = ReturnType<typeof JobChangesSchema.parse>;

const jobUrl = (slug: string) => new URL(`/jobs/${slug}`, SITE).href;

/** Resolves true once the live site was built from the run that started at `startedAt`, or a later one */
async function waitForDeploy(startedAt: string): Promise<boolean> {
  const deadline = Date.now() + DEPLOY_TIMEOUT_MS;
  while (true) {
    try {
      const res = await fetch(new URL("/version.json", SITE), { cache: "no-store" });
      if (res.ok) {
        const { run } = (await res.json()) as { run: string | null };
        // both are ISO timestamps in UTC, so they sort as text
        if (run && run >= startedAt) return true;
      }
    } catch {
      // not reachable yet, keep polling
    }
    // the last check is at the deadline itself
    const left = deadline - Date.now();
    if (left <= 0) return false;
    await new Promise((resolve) => setTimeout(resolve, Math.min(POLL_MS, left)));
  }
}

/** Google's notifications in quota order: new jobs first, then closed, then dropped */
export function googleNotifications(changes: Changes, quota = GOOGLE_DAILY_QUOTA) {
  return [
    ...changes.opened.map((slug) => ({ url: jobUrl(slug), type: "URL_UPDATED" as const })),
    ...changes.closed.map((slug) => ({ url: jobUrl(slug), type: "URL_UPDATED" as const })),
    ...changes.dropped.map((slug) => ({ url: jobUrl(slug), type: "URL_DELETED" as const })),
  ].slice(0, quota);
}

async function pingIndexNow(urls: string[]): Promise<void> {
  const host = new URL(SITE).host;
  // the protocol takes up to 10,000 URLs per request
  for (let i = 0; i < urls.length; i += 10_000) {
    const res = await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        host,
        key: INDEXNOW_KEY,
        keyLocation: new URL(`/${INDEXNOW_KEY}.txt`, SITE).href,
        urlList: urls.slice(i, i + 10_000),
      }),
    });
    if (!res.ok) throw new Error(`IndexNow ${res.status}: ${await res.text()}`);
  }
  console.log(`IndexNow: submitted ${urls.length} URLs`);
}

const base64url = (data: string | Buffer) => Buffer.from(data).toString("base64url");

/** OAuth token for a service account, from a self-signed JWT */
async function googleToken(key: { client_email: string; private_key: string }, scope = "https://www.googleapis.com/auth/indexing"): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = base64url(
    JSON.stringify({
      iss: key.client_email,
      scope,
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    }),
  );
  const signature = createSign("RSA-SHA256").update(`${header}.${claims}`).sign(key.private_key, "base64url");
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${header}.${claims}.${signature}` }),
  });
  if (!res.ok) throw new Error(`Google token ${res.status}: ${await res.text()}`);
  return ((await res.json()) as { access_token: string }).access_token;
}

async function pingGoogle(changes: Changes, keyJson: string): Promise<void> {
  const token = await googleToken(JSON.parse(keyJson));
  const notifications = googleNotifications(changes);
  const total = changes.opened.length + changes.closed.length + changes.dropped.length;
  let sent = 0;
  for (const notification of notifications) {
    const res = await fetch("https://indexing.googleapis.com/v3/urlNotifications:publish", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(notification),
    });
    if (res.status === 429) {
      console.warn("Google Indexing API: daily quota used up");
      break;
    }
    if (!res.ok) throw new Error(`Google Indexing API ${res.status} for ${notification.url}: ${await res.text()}`);
    sent++;
  }
  console.log(`Google Indexing API: notified ${sent} of ${total} changed URLs`);
}

/** The URLs in a sitemap file */
const locs = (xml: string) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]!);

async function getText(url: string): Promise<string> {
  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.text();
}

/** The site's Search Console property the service account can use: the whole domain, or the https:// one. */
export function searchConsoleSite(entries: { siteUrl: string; permissionLevel: string }[], site = SITE): string | undefined {
  const usable = new Set(entries.filter((e) => e.permissionLevel !== "siteUnverifiedUser").map((e) => e.siteUrl));
  return [`sc-domain:${new URL(site).host}`, new URL("/", site).href].find((s) => usable.has(s));
}

/**
 * Checks that the live sitemap, which every build writes anew, lists the new
 * jobs, then asks Google to read it again through the Search Console API.
 */
async function updateSitemap(changes: Changes, keyJson: string | undefined): Promise<void> {
  const index = new URL("/sitemap.xml", SITE).href;
  const files = locs(await getText(index)).filter((url) => url.includes("/sitemap-jobs-"));
  const listed = new Set((await Promise.all(files.map(getText))).flatMap(locs));
  // a job posted on two boards is listed once, so a few new ones may be missing
  const found = changes.opened.filter((slug) => listed.has(jobUrl(slug))).length;
  console.log(`Sitemap: ${listed.size} open jobs, ${found} of ${changes.opened.length} new ones listed`);
  if (!listed.size || (changes.opened.length && !found)) throw new Error("The live sitemap doesn't list the new jobs");

  if (!keyJson) {
    console.log("GOOGLE_INDEXING_KEY not set, sitemap not submitted to Google");
    return;
  }
  const headers = { Authorization: `Bearer ${await googleToken(JSON.parse(keyJson), "https://www.googleapis.com/auth/webmasters")}` };
  const api = "https://www.googleapis.com/webmasters/v3/sites";
  const res = await fetch(api, { headers });
  if (!res.ok) throw new Error(`Search Console API ${res.status}: ${await res.text()}`);
  const { siteEntry = [] } = (await res.json()) as { siteEntry?: { siteUrl: string; permissionLevel: string }[] };
  const property = searchConsoleSite(siteEntry);
  if (!property) throw new Error(`The service account has no access to ${SITE} in Search Console`);
  const put = await fetch(`${api}/${encodeURIComponent(property)}/sitemaps/${encodeURIComponent(index)}`, { method: "PUT", headers });
  if (!put.ok) throw new Error(`Search Console API ${put.status}: ${await put.text()}`);
  console.log(`Submitted ${index} to Google (${property})`);
}

/** Logs a failed ping, as a warning on the run's page in GitHub Actions */
function warn(err: unknown): void {
  const message = String(err);
  const escaped = message.replaceAll("%", "%25").replaceAll("\r", "%0D").replaceAll("\n", "%0A");
  console.error(process.env.GITHUB_ACTIONS ? `::warning::${escaped}` : message);
}

const TASKS = ["wait", "sitemap", "google", "indexnow"];

async function main() {
  const args = process.argv.slice(2);
  const unknown = args.filter((a) => a !== "--no-wait" && !TASKS.includes(a));
  if (unknown.length) throw new Error(`unknown argument ${unknown.join(", ")}; tasks are ${TASKS.join(", ")}`);
  const named = args.filter((a) => TASKS.includes(a));
  const runs = (task: string) => (named.length ? named.includes(task) : task !== "wait" || !args.includes("--no-wait"));

  const changes = JobChangesSchema.parse(JSON.parse(await readFile(join(DATA_DIR, "runs", "changes.json"), "utf8")));
  const urls = [...changes.opened, ...changes.closed, ...changes.dropped].map(jobUrl);
  if (!urls.length) {
    console.log("No job pages changed, nothing to ping");
    return;
  }

  if (runs("wait")) {
    console.log(`Waiting for ${SITE} to serve the run from ${changes.startedAt}…`);
    if (!(await waitForDeploy(changes.startedAt))) {
      console.error(`The deploy didn't go live within ${DEPLOY_TIMEOUT_MS / 60_000} minutes; not pinging`);
      process.exitCode = 1;
      return;
    }
    console.log("The deploy is live");
  }

  const googleKey = process.env.GOOGLE_INDEXING_KEY;
  if (runs("sitemap")) await updateSitemap(changes, googleKey).catch(warn);
  if (runs("indexnow")) await pingIndexNow(urls).catch(warn);
  if (runs("google")) {
    if (googleKey) await pingGoogle(changes, googleKey).catch(warn);
    else console.log("GOOGLE_INDEXING_KEY not set, Google not notified");
  }
}

if (import.meta.main) await main();
