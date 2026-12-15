import { describe, expect, test } from "bun:test";
import { englishOnly, isTranslated, localizePath, stripLang, withLangs } from "./i18n.ts";

describe("localizePath", () => {
  test("prefixes hub pages, down to country and German-state level", () => {
    for (const path of [
      "/technologies", "/technologies/python", "/technologies/python/remote", "/technologies/python/germany",
      "/locations/germany", "/companies/google", "/remote/germany", "/analytics/history", "/today",
      "/management/germany", "/management/c-level/germany", "/marketing/remote/germany",
      "/medicine/locations/bavaria", "/medicine/specialties/cardiology/bavaria", "/medicine/levels/resident", "/medicine/hospitals",
      "/reports/tech/2026-11",
    ]) {
      expect(isTranslated(path)).toBe(true);
      expect(localizePath(path, "fr")).toBe(`/fr${path}`);
    }
    expect(localizePath("/", "de")).toBe("/de");
  });

  test("keeps deeper pages on their English path", () => {
    for (const path of [
      "/jobs/some-job", "/today/page/2", "/medicine/today/page/3", "/analytics/history/2026-12-01",
      "/companies/google/python", "/companies/google/page/2", "/locations/germany/berlin",
      "/management/germany/berlin", "/marketing/germany/berlin", "/technologies/python/germany/berlin",
      "/medicine/locations/bavaria/muenchen", "/medicine/locations/bavaria/page/2",
      "/medicine/specialties/cardiology/bavaria/muenchen", "/medicine/hospitals/helios",
      "/medicine/levels/resident/cardiology", "/medicine/levels/resident/cardiology/bavaria",
    ]) {
      expect(isTranslated(path)).toBe(false);
      expect(localizePath(path, "fr")).toBe(path);
    }
  });

  test("English never takes a prefix", () => {
    expect(localizePath("/technologies/python", "en")).toBe("/technologies/python");
  });
});

test("stripLang gives the English path", () => {
  expect(stripLang("/fr/technologies/python")).toBe("/technologies/python");
  expect(stripLang("/technologies/python")).toBe("/technologies/python");
});

test("withLangs crosses paths with every language, englishOnly keeps one", () => {
  const paths = [{ params: { tech: "python" } }];
  expect(withLangs(paths).map((p) => p.params.lang)).toEqual([undefined, "uk", "es", "de", "fr"]);
  expect(englishOnly(paths)).toEqual([{ params: { tech: "python", lang: undefined } }]);
});
