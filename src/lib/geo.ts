/**
 * Coordinates of the places medical jobs are in, for the "near a town" search
 * (/medicine/near). scripts/geocode.ts looks each place up in GeoNames
 * (https://www.geonames.org, CC BY 4.0) and keeps the result in
 * data/geo/places.json, so the build never needs the network.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { MedicinePlace } from "./medicine.ts";

/** [latitude, longitude], rounded to 3 decimals (about 100 m) */
export type LatLon = readonly [number, number];

// from the working directory, like jobs.ts: the build bundles this module elsewhere
export const PLACES_FILE = join(process.cwd(), "data", "geo", "places.json");

/**
 * A place's key in places.json: its area (German state or other country) and
 * the city as the job labels write it, "bavaria/München". Labels outside
 * Germany sometimes name a region instead ("france/Bouches-du-Rhône"); those
 * get the region's largest town.
 */
export const placeKey = (place: MedicinePlace) => (place.area && place.city ? `${place.area}/${place.city.name}` : undefined);

/** Every looked-up place; null for one GeoNames has no match for, so the daily run doesn't retry it. */
export type PlaceTable = Record<string, LatLon | null>;

let table: PlaceTable | undefined;

export function placeTable(): PlaceTable {
  return (table ??= JSON.parse(readFileSync(PLACES_FILE, "utf8")) as PlaceTable);
}

export const coordsOf = (place: MedicinePlace): LatLon | undefined => {
  const key = placeKey(place);
  return (key && placeTable()[key]) || undefined;
};

/** Great-circle distance in km. */
export function distanceKm([lat1, lon1]: LatLon, [lat2, lon2]: LatLon): number {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(a));
}

/** The radii the search offers, in km */
export const RADII = [10, 25, 50, 100] as const;
