import type { APIRoute } from "astro";
import { getNearIndex } from "../../../lib/near.ts";

/** Every place with medical jobs and coordinates, for the "near a town" search (src/lib/near.ts). */
export const GET: APIRoute = async () =>
  new Response(JSON.stringify((await getNearIndex()).places), {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
