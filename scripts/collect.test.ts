import { afterEach, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { StagedWrites } from "../src/lib/job-files.ts";
import type { SourceRun } from "../src/lib/schema.ts";
import { collect, summaryTable } from "./collect.ts";
import { type Fetched, writePart } from "./fetch.ts";

const AT = "2026-12-28T05:00:00.000Z";
const dirs: string[] = [];
const tempDir = async () => {
  const dir = await mkdtemp(join(tmpdir(), "collect-"));
  dirs.push(dir);
  return dir;
};
afterEach(async () => {
  for (const dir of dirs.splice(0)) await rm(dir, { recursive: true, force: true });
});

const source = (company: string, more: Partial<SourceRun> = {}): SourceRun => ({
  company, source: "greenhouse", status: "ok", fetched: 5, invalid: 0, open: 5, new: 1, closed: 0, fallbackStreak: 0, broken: false, ...more,
});
const company = (key: string) => ({ key, name: key, source: "greenhouse", boardToken: key });

async function dataWith(keys: string[], sources: SourceRun[]) {
  const data = await tempDir();
  await mkdir(join(data, "runs"), { recursive: true });
  await mkdir(join(data, "jobs"), { recursive: true });
  await writeFile(join(data, "companies.json"), JSON.stringify(keys.map(company)));
  await writeFile(join(data, "runs", "latest.json"), JSON.stringify({ startedAt: AT, finishedAt: AT, sources }));
  return data;
}

const fetched = (key: string, startedAt = AT): Fetched => ({
  startedAt, changed: true, sources: [source(key)], changes: { opened: [`${key}-new`], closed: [], dropped: [] },
});

describe("collect", () => {
  test("applies each board's writes and removals, and adds up the changes", async () => {
    const out = await tempDir();
    for (const key of ["a", "b"]) {
      const board = await dataWith(["a", "b"], []);
      const staged = new StagedWrites();
      await staged.write(join(board, "jobs", `${key}.1.json`), `"${key}"`);
      staged.remove(join(board, "jobs", `${key}.json`));
      await writePart(out, board, staged, fetched(key));
    }
    const data = await dataWith(["a", "b"], []);
    await writeFile(join(data, "jobs", "a.json"), "old");

    const staged = new StagedWrites();
    const total = await collect(out, data, AT, staged);
    await staged.commit();
    expect(total.changes.opened).toEqual(["a-new", "b-new"]);
    expect(await readFile(join(data, "jobs", "a.1.json"), "utf8")).toBe('"a"');
    expect(await readFile(join(data, "jobs", "b.1.json"), "utf8")).toBe('"b"');
    expect(readFile(join(data, "jobs", "a.json"), "utf8")).rejects.toThrow("ENOENT");
  });

  test("a board without a result counts as a fallback and keeps its open jobs", async () => {
    const out = await tempDir();
    await writePart(out, await tempDir(), new StagedWrites(), fetched("a"));
    const data = await dataWith(["a", "b"], [source("b", { status: "fallback", open: 7, fallbackStreak: 2 })]);
    const b = (await collect(out, data, AT, new StagedWrites())).sources.find((s) => s.company === "b");
    expect(b).toMatchObject({ status: "fallback", open: 7, fallbackStreak: 3, broken: true });
  });

  test("refuses results of another run, and no results at all", async () => {
    const out = await tempDir();
    const data = await dataWith(["a"], []);
    expect(collect(out, data, AT, new StagedWrites())).rejects.toThrow("no board results");
    await writePart(out, await tempDir(), new StagedWrites(), fetched("a", "2026-12-27T05:00:00.000Z"));
    expect(collect(out, data, AT, new StagedWrites())).rejects.toThrow("is from the run of");
  });
});

test("summaryTable lists fallbacks first", () => {
  const rows = summaryTable([source("a"), source("z", { status: "fallback", reason: "HTTP 404\n| x", fallbackStreak: 2 })]).split("\n");
  expect(rows[2]).toContain("| z | ⚠️ kept old data, 2 in a row: HTTP 404  x |");
  expect(rows[3]).toStartWith("| a |");
});
