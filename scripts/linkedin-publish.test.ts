import { expect, test } from "bun:test";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isPublished, postedTemplates, readDraft } from "./linkedin-publish.ts";

test("a day counts as published once a run left its receipt", async () => {
  const urls: string[] = [];
  const github = (count: number) => async (url: string) => (urls.push(url), Response.json({ artifacts: Array(count).fill({ created_at: "2026-12-29T08:00:00Z" }) }));
  expect(await isPublished("2026-12-28", "a/b", "t", github(0))).toBe(false);
  expect(await isPublished("2026-12-28", "a/b", "t", github(1))).toBe(true);
  expect(urls[0]).toBe("https://api.github.com/repos/a/b/actions/artifacts?name=linkedin-published-2026-12-28");
  // published from a computer
  expect(await isPublished("2026-12-27", "a/b", "t", github(0))).toBe(true);
});

test("when GitHub can't say, nothing is taken for unpublished", async () => {
  expect(isPublished("2026-12-28", "a/b", "t", async () => new Response("", { status: 500 }))).rejects.toThrow("HTTP 500");
});

test("reads the approved draft, and refuses an incomplete one", async () => {
  const folder = await mkdtemp(join(tmpdir(), "linkedin-"));
  expect(readDraft(folder)).rejects.toThrow("found 0");
  const draft = { date: "2026-12-28", text: "Hi", url: "https://workog.com", alt: "A chart" };
  await writeFile(join(folder, "2026-12-28.png"), new Uint8Array([1, 2]));
  await writeFile(join(folder, "2026-12-28.json"), JSON.stringify(draft));
  expect(await readDraft(folder)).toEqual({ ...draft, png: new Uint8Array([1, 2]) });
  await writeFile(join(folder, "2026-12-28.json"), JSON.stringify({ ...draft, text: "" }));
  expect(readDraft(folder)).rejects.toThrow("no text");
});

test("knows when each template was last posted", async () => {
  const github = async (url: string) => Response.json({ artifacts: url.endsWith("=linkedin-story-pay-2") ? [{ created_at: "2027-01-03T08:00:00Z" }, { created_at: "2026-12-30T08:00:00Z" }] : [] });
  expect(await postedTemplates(["juniors", "pay"], 3, "a/b", "t", github)).toEqual(new Map([["juniors-1", "2026-12-27"], ["pay-2", "2027-01-03"]]));
});
