/**
 * Combines the boards fetched one per job in the daily workflow
 * (`fetch.ts <key> --part=<dir>`) into one run: puts their job and archive files
 * into data/, then writes the files all boards share (data/runs, data/history).
 *
 *   bun scripts/collect.ts <dir> --started-at=<time>
 *
 * A board without a result, because its job crashed or ran out of time, keeps
 * its previous files and counts as a fallback, so the others are still published.
 */
import { appendFile, readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { z } from "zod";
import { clearStaged, StagedWrites } from "../src/lib/job-files.ts";
import { type CompanyConfig, CompanyConfigSchema, RunSchema, type SourceRun } from "../src/lib/schema.ts";
import { listArg } from "./args.ts";
import { type Fetched, fallbackSource, finishRun, PartSchema } from "./fetch.ts";

const DATA_DIR = join(import.meta.dirname, "..", "data");

async function filesIn(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true, recursive: true }).catch(() => []);
  return entries.filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name)).sort();
}

const readJson = async (path: string): Promise<unknown> => JSON.parse(await readFile(path, "utf8"));

/** Stages the boards' files and adds up their results. */
export async function collect(dir: string, dataDir: string, startedAt: string, staged: StagedWrites): Promise<Fetched> {
  const companies: CompanyConfig[] = z.array(CompanyConfigSchema).parse(await readJson(join(dataDir, "companies.json")));
  const prevRun = RunSchema.safeParse(await readJson(join(dataDir, "runs", "latest.json")).catch(() => null)).data;
  const total: Fetched = { startedAt, changed: false, sources: [], changes: { opened: [], closed: [], dropped: [] } };

  const parts = await filesIn(join(dir, "parts"));
  if (!parts.length) throw new Error(`no board results in ${dir}`);
  for (const file of parts) {
    const part = PartSchema.parse(await readJson(file));
    // job files leave out a lastSeenAt equal to the run's time, so another run's files would read back wrong
    if (part.startedAt !== startedAt) throw new Error(`${file} is from the run of ${part.startedAt}, not ${startedAt}`);
    total.changed ||= part.changed;
    total.sources.push(...part.sources);
    for (const kind of ["opened", "closed", "dropped"] as const) total.changes[kind].push(...part.changes[kind]);
    for (const path of part.removed) staged.remove(join(dataDir, path));
  }
  for (const file of await filesIn(join(dir, "data"))) {
    await staged.write(join(dataDir, relative(join(dir, "data"), file)), await readFile(file, "utf8"));
  }

  const done = new Set(total.sources.map((s) => s.company));
  for (const company of companies.filter((c) => !done.has(c.key))) {
    const prev = prevRun?.sources.find((s) => s.company === company.key);
    const counts = { fetched: 0, invalid: 0, open: prev?.open ?? 0 };
    total.sources.push(fallbackSource(company, prev, "its fetch job crashed or ran out of time", counts));
    total.changed = true; // so the streak is committed
  }
  return total;
}

/** The boards as a Markdown table for the workflow run's page, fallbacks first. */
export function summaryTable(sources: SourceRun[]): string {
  const failed = (s: SourceRun) => Number(s.status === "fallback");
  const rows = [...sources]
    .sort((a, b) => failed(b) - failed(a) || a.company.localeCompare(b.company))
    .map((s) => {
      const status = failed(s) ? `⚠️ kept old data, ${s.fallbackStreak} in a row: ${(s.reason ?? "").replace(/[|\r\n]+/g, " ")}` : "✅";
      return `| ${s.company} | ${status} | ${s.open} | ${s.new} | ${s.closed} |`;
    });
  return ["| Board | Status | Open | New | Closed |", "| --- | --- | ---: | ---: | ---: |", ...rows].join("\n") + "\n";
}

async function main() {
  const args = process.argv.slice(2);
  const dir = args.find((a) => !a.startsWith("--"));
  const [startedAt] = listArg(args, "started-at");
  if (!dir || !startedAt) throw new Error("usage: bun scripts/collect.ts <dir> --started-at=<time>");

  await clearStaged(DATA_DIR);
  const staged = new StagedWrites();
  const fetched = await collect(dir, DATA_DIR, startedAt, staged);
  await finishRun(DATA_DIR, staged, fetched);
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, summaryTable(fetched.sources));
}

if (import.meta.main) await main();
