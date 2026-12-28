/**
 * Publishes a draft made by scripts/linkedin-daily.ts on the Facebook Page, with
 * the same text and chart as on LinkedIn. For .github/workflows/linkedin.yml.
 *
 *   bun scripts/facebook-publish.ts --check 2026-12-27   # is that day still to be published?
 *   bun scripts/facebook-publish.ts <folder>             # publish the draft in the folder
 *   bun scripts/facebook-publish.ts <folder> --dry-run   # show it, send nothing
 *
 * As on LinkedIn, a publishing run leaves an artifact named after the day, and a
 * day with one isn't published again.
 */
import { appendFile, writeFile } from "node:fs/promises";
import { publish } from "./facebook-api.ts";
import { artifacts, env, readDraft } from "./linkedin-publish.ts";

/** Posted from a computer, so no run left an artifact */
const BY_HAND = ["2026-12-27"];

const isPublished = async (date: string) => BY_HAND.includes(date) || (await artifacts(`facebook-published-${date}`, env("GITHUB_REPOSITORY"), env("GITHUB_TOKEN"))).length > 0;

async function main() {
  const [first, second] = process.argv.slice(2);
  if (!first) throw new Error("name a folder, or --check and a day");
  if (first === "--check") {
    if (!second) throw new Error("--check needs a day");
    const done = await isPublished(second);
    console.log(done ? `${second} is already on Facebook.` : `${second} is still to be published on Facebook.`);
    if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `publish=${!done}\n`);
    return;
  }
  const draft = await readDraft(first);
  if (second === "--dry-run") return console.log(`Dry run: nothing was sent. Would post on the Facebook Page, with the chart (${draft.png.byteLength} bytes):\n\n${draft.text}\n\nAlt text: ${draft.alt}`);
  if (second) throw new Error(`unknown option ${second}`);
  if (await isPublished(draft.date)) return console.log(`${draft.date} is already on Facebook; nothing sent.`);
  const link = await publish(draft, env("FACEBOOK_PAGE_TOKEN"), env("FACEBOOK_PAGE_ID"));
  await writeFile("published.txt", `${link}\n`);
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, `Published on Facebook: ${link}\n`);
  console.log(`Published: ${link}`);
}

if (import.meta.main) await main();
