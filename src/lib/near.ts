/**
 * The data behind the "near a town" search (/medicine/near). There is no
 * search backend, so the page does the search in the browser from files the
 * build writes: every place with coordinates (/medicine/near/places.json),
 * and the jobs split into 2° × 2° tiles (/medicine/near/tiles/<lat>_<lon>.json),
 * so a search fetches only the tiles its circle touches rather than all
 * ~30,000 medical jobs.
 */
import { getOpenMedicineJobs } from "./jobs.ts";
import { medicinePlaceOf } from "./medicine.ts";
import { coordsOf, type LatLon } from "./geo.ts";

/** Tile size in degrees; must match the page's script */
export const TILE_DEG = 2;

export const tileOf = ([lat, lon]: LatLon) => `${Math.floor(lat / TILE_DEG) * TILE_DEG}_${Math.floor(lon / TILE_DEG) * TILE_DEG}`;

/** [area slug, city slug, city name, lat, lon, open jobs] */
export type NearPlace = [string, string, string, number, number, number];

/** [index into places, job slug, title, employer, specialty, level, first seen (YYYY-MM-DD)] */
export type NearJob = [number, string, string, string, string, string, string];

export interface NearIndex {
  places: NearPlace[];
  tiles: Map<string, NearJob[]>;
}

let cache: Promise<NearIndex> | undefined;

/** Medical jobs by place and tile, newest first within each tile; jobs without coordinates are left out. */
export function getNearIndex(): Promise<NearIndex> {
  return (cache ??= (async () => {
    const places: NearPlace[] = [];
    const placeAt = new Map<string, number>();
    const tiles = new Map<string, NearJob[]>();
    const jobs = [...(await getOpenMedicineJobs())].sort((a, b) => b.firstSeenAt.localeCompare(a.firstSeenAt));
    for (const job of jobs) {
      const place = medicinePlaceOf(job);
      const at = coordsOf(place);
      if (!at || !place.area || !place.city) continue;
      const key = `${place.area}/${place.city.slug}`;
      let i = placeAt.get(key);
      if (i === undefined) {
        i = places.length;
        placeAt.set(key, i);
        places.push([place.area, place.city.slug, place.city.name, at[0], at[1], 0]);
      }
      places[i]![5]++;
      const tile = tileOf(at);
      const row: NearJob = [i, job.slug, job.title, job.employer ?? "", job.specialty ?? "", job.level ?? "", job.firstSeenAt.slice(0, 10)];
      const list = tiles.get(tile);
      if (list) list.push(row);
      else tiles.set(tile, [row]);
    }
    return { places, tiles };
  })());
}
