import { describe, expect, test } from "bun:test";
import { dropBoardDuplicates, surnameOf } from "./board-duplicates.ts";
import type { Job } from "./schema.ts";

const job = (company: string, employer: string, extra: Partial<Job> = {}): Job => ({
  id: `${company}:${employer}`,
  slug: "x",
  company,
  employer,
  title: "Weiterbildungsassistent/in Allgemeinmedizin",
  locations: ["Augsburg, Bayern, Germany"],
  remote: false,
  category: "medicine",
  specialty: "general-practice",
  level: "resident",
  descriptionHtml: "",
  applyUrl: "https://example.com",
  firstSeenAt: "2026-12-01T00:00:00.000Z",
  lastSeenAt: "2026-12-01T00:00:00.000Z",
  source: company,
  ...extra,
});

describe("surnameOf", () => {
  test("takes the last name word, skipping practice words and titles", () => {
    expect(surnameOf("Praxis Dr. med. Thomas Gerlach")).toBe("gerlach");
    expect(surnameOf("Praxis Dr. P. Brandl und Team")).toBe("brandl");
    expect(surnameOf("MVZ Dr. med. Arman Behdjati-Lindner")).toBe("lindner");
  });
});

describe("dropBoardDuplicates", () => {
  test("keeps the KVB ad when KoStA and the Hausärzteverband list the same opening", () => {
    const kvb = job("kvb", "Praxis Dr. med. Peter Brandl");
    const kosta = job("kosta", "Praxis Dr. P. Brandl und Team");
    const hav = job("hausaerzteverband", "Praxis Dr. Peter Brandl");
    expect(dropBoardDuplicates([hav, kosta, kvb])).toEqual([kvb]);
  });

  test("keeps different openings: another town, level or doctor, a closed job, or a non-board source", () => {
    const kvb = job("kvb", "Praxis Dr. Markus Roder");
    const jobs = [
      kvb,
      job("kosta", "Praxis Dr. Markus Huber"),
      job("kosta", "Praxis Dr. Markus Roder", { locations: ["München, Bayern, Germany"] }),
      job("hausaerzteverband", "Praxis Dr. Markus Roder", { level: "specialist" }),
      job("kosta", "Praxis Dr. Markus Roder", { closedAt: "2026-11-30T00:00:00.000Z" }),
      job("arbeitsagentur", "Praxis Dr. Markus Roder"),
    ];
    expect(dropBoardDuplicates(jobs)).toEqual(jobs);
  });
});
