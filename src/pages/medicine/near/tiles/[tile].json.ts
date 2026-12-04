import type { APIRoute, GetStaticPaths } from "astro";
import { getNearIndex } from "../../../../lib/near.ts";

/** The medical jobs in one 2° × 2° tile, for the "near a town" search (src/lib/near.ts). */
export const getStaticPaths = (async () =>
  [...(await getNearIndex()).tiles.keys()].map((tile) => ({ params: { tile } }))) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ params }) =>
  new Response(JSON.stringify((await getNearIndex()).tiles.get(params.tile!) ?? []), {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
