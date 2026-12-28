/**
 * Publishes a draft made by scripts/linkedin-daily.ts on your own LinkedIn
 * profile, exactly as it was drafted. For .github/workflows/linkedin.yml.
 *
 *   bun scripts/linkedin-publish.ts --check 2026-12-27   # is that day still to be published?
 *   bun scripts/linkedin-publish.ts <folder>             # publish the draft in the folder
 *
 * A LinkedIn token can't read a profile's posts, so each publishing run leaves
 * an artifact named after the day, and a day with one isn't published again, and
 * one named after the story and template, so the next posts can take others.
 */
import { appendFile, readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { publish } from "./linkedin-api.ts";

/** Posts published from a computer, before GitHub kept track, and their template */
const BY_HAND: Record<string, string> = { "2026-12-27": "juniors-1" };

type Fetch = (url: string, init: RequestInit) => Promise<Response>;

export const receiptName = (date: string) => `linkedin-published-${date}`;

/** The artifacts with a name, newest first */
export async function artifacts(name: string, repo: string, githubToken: string, request: Fetch = fetch): Promise<{ created_at: string }[]> {
  const res = await request(`https://api.github.com/repos/${repo}/actions/artifacts?name=${name}`, {
    headers: { Authorization: `Bearer ${githubToken}`, Accept: "application/vnd.github+json" },
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`GitHub: looking up what is published failed with HTTP ${res.status}`);
  return ((await res.json()) as { artifacts: { created_at: string }[] }).artifacts;
}

export async function isPublished(date: string, repo: string, githubToken: string, request: Fetch = fetch): Promise<boolean> {
  return date in BY_HAND || (await artifacts(receiptName(date), repo, githubToken, request)).length > 0;
}

/** The day each template was last posted, by its key such as "juniors-1" */
export async function postedTemplates(stories: readonly string[], templates: number, repo: string, githubToken: string, request: Fetch = fetch): Promise<Map<string, string>> {
  const posted = new Map(Object.entries(BY_HAND).map(([date, key]) => [key, date]));
  const keys = stories.flatMap((s) => Array.from({ length: templates }, (_, t) => `${s}-${t + 1}`));
  await Promise.all(
    keys.map(async (key) => {
      const last = (await artifacts(`linkedin-story-${key}`, repo, githubToken, request)).map((a) => a.created_at.slice(0, 10)).sort().at(-1);
      if (last) posted.set(key, last);
    }),
  );
  return posted;
}

/** Reads the one draft in a folder */
export async function readDraft(folder: string) {
  const files = (await readdir(folder)).filter((f) => f.endsWith(".json"));
  if (files.length !== 1) throw new Error(`expected one draft in ${folder}, found ${files.length}`);
  const draft = JSON.parse(await readFile(join(folder, files[0]!), "utf8")) as Record<"date" | "text" | "url" | "alt", string>;
  for (const key of ["date", "text", "url", "alt"] as const) if (typeof draft[key] !== "string" || !draft[key]) throw new Error(`the draft has no ${key}`);
  return { ...draft, png: new Uint8Array(await readFile(join(folder, files[0]!.replace(/\.json$/, ".png")))) };
}

export const env = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
};

async function main() {
  const [first, date] = process.argv.slice(2);
  if (!first) throw new Error("name a folder, or --check and a day");
  if (first === "--check") {
    if (!date) throw new Error("--check needs a day");
    const done = await isPublished(date, env("GITHUB_REPOSITORY"), env("GITHUB_TOKEN"));
    console.log(done ? `${date} is already published.` : `${date} is still to be published.`);
    if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `publish=${!done}\n`);
    return;
  }
  const draft = await readDraft(first);
  if (await isPublished(draft.date, env("GITHUB_REPOSITORY"), env("GITHUB_TOKEN"))) return console.log(`${draft.date} is already published; nothing sent.`);
  const link = await publish(draft, env("LINKEDIN_ACCESS_TOKEN"));
  await writeFile("published.txt", `${link}\n`);
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, `Published: ${link}\n`);
  console.log(`Published: ${link}`);
}

if (import.meta.main) await main();
