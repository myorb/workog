import { describe, expect, test } from "bun:test";
import { buildGazetteer, fold, formatTable, locate, nameVariants } from "./geocode.ts";
import { distanceKm } from "../src/lib/geo.ts";
import { tileOf } from "../src/lib/near.ts";

// cities500.txt columns: id, name, ascii, alternates, lat, lon, class, code, country, cc2, admin1, admin2, admin3, admin4, population
const town = (name: string, alternates: string, lat: number, lon: number, country: string, admin1: string, admin2: string, population: number) =>
  ["1", name, fold(name), alternates, lat, lon, "P", "PPL", country, "", admin1, admin2, "", "", population].join("\t");

const g = buildGazetteer(
  [
    town("Munich", "München,Muenchen", 48.13743, 11.57549, "DE", "02", "091", 1_500_000),
    town("Mühldorf am Inn", "", 48.24, 12.52, "DE", "02", "091", 18_000),
    town("Neustadt an der Aisch", "", 49.58, 10.61, "DE", "02", "095", 12_000),
    town("Neustadt bei Coburg", "Neustadt", 50.33, 11.12, "DE", "02", "094", 15_000),
    town("Neustadt", "", 49.35, 8.14, "DE", "08", "00", 53_000),
    town("Marseille", "", 43.2965, 5.3698, "FR", "93", "13", 870_000),
    town("Aix-en-Provence", "", 43.53, 5.45, "FR", "93", "13", 145_000),
  ].join("\n"),
  "DE.02\tBavaria\tBavaria\t1",
  "FR.93.13\tBouches-du-Rhône\tBouches-du-Rhone\t2",
  JSON.stringify({
    features: [{ properties: { NUTS_ID: "AT124", CNTR_CODE: "AT", NAME_LATN: "Waldviertel", NUTS_NAME: "Waldviertel", LAT: 48.6361, LON: 15.32 } }],
  }),
);

describe("fold", () => {
  test("ignores accents, ß, case and hyphens", () => {
    expect(fold("Groß-Gerau")).toBe(fold("gross gerau"));
    expect(fold("Mühldorf")).toBe("muhldorf");
  });
});

describe("nameVariants", () => {
  test("writes out German abbreviations", () => {
    expect(nameVariants("Mühldorf a.Inn")).toContain("Mühldorf am Inn");
    expect(nameVariants("Neustadt a.d.Aisch")).toContain("Neustadt an der Aisch");
  });
  test("drops brackets, districts and Landkreis", () => {
    expect(nameVariants("Halle (Saale)")).toContain("Halle");
    expect(nameVariants("Berlin-Mitte")).toContain("Berlin");
    expect(nameVariants("Landkreis Kitzingen")).toContain("Kitzingen");
  });
});

describe("locate", () => {
  test("finds a town by an alternate name", () => {
    expect(locate(g, "DE", "München", "02")).toEqual([48.137, 11.575]);
  });
  test("keeps to the state, and takes the largest town of a shared name there", () => {
    expect(locate(g, "DE", "Neustadt", "02")).toEqual([50.33, 11.12]);
    expect(locate(g, "DE", "Neustadt", "08")).toEqual([49.35, 8.14]);
  });
  test("reads abbreviated German names", () => {
    expect(locate(g, "DE", "Mühldorf a.Inn", "02")).toEqual([48.24, 12.52]);
    expect(locate(g, "DE", "Neustadt a.d.Aisch", "02")).toEqual([49.58, 10.61]);
  });
  test("gives a GeoNames region its largest town", () => {
    expect(locate(g, "FR", "Bouches-du-Rhône")).toEqual([43.297, 5.37]);
  });
  test("gives a NUTS region its label point, by name or by code", () => {
    expect(locate(g, "AT", "Waldviertel")).toEqual([48.636, 15.32]);
    expect(locate(g, "AT", "At124")).toEqual([48.636, 15.32]);
  });
  test("misses what isn't a place", () => {
    expect(locate(g, "DE", "Remote with travel to site", "02")).toBeUndefined();
  });
});

test("formatTable writes one sorted place per line", () => {
  expect(formatTable({ "b/B": null, "a/A": [1, 2] })).toBe('{\n"a/A":[1,2],\n"b/B":null\n}\n');
});

test("distanceKm", () => {
  // München to Augsburg is about 57 km as the crow flies
  expect(Math.round(distanceKm([48.137, 11.575], [48.366, 10.894]))).toBe(56);
});

test("tileOf rounds down to 2° tiles, below zero too", () => {
  expect(tileOf([48.137, 11.575])).toBe("48_10");
  expect(tileOf([51.5, -0.12])).toBe("50_-2");
});
