import type { Job } from "./schema.ts";

/**
 * Bavarian practices often post the same opening on several boards. The
 * sources run independently, so the same job arrives from more than one; the
 * one from the board earlier in this list wins.
 */
export const BOARD_PRECEDENCE = ["kvb", "kosta", "hausaerzteverband"] as const;

/** Words in an employer name that say nothing about which practice it is. */
const GENERIC = new Set([
  "praxis", "einzelpraxis", "gemeinschaftspraxis", "praxisgemeinschaft", "hausarztpraxis", "mvz", "einrichtung",
  "med", "univ", "prof", "dres", "dipl", "medic", "und", "team", "kollegen", "partner", "herr", "frau",
]);

/** The doctor's surname in an employer name: "Praxis Dr. med. Thomas Gerlach" → gerlach, "… Behdjati-Lindner" → lindner. */
export const surnameOf = (employer: string | undefined) =>
  (employer ?? "").toLowerCase().match(/[a-zäöüß]{3,}/g)?.filter((w) => !GENERIC.has(w)).at(-1);

const sameOpening = (a: Job, b: Job) => {
  if (a.locations[0] !== b.locations[0] || a.level !== b.level || a.specialty !== b.specialty) return false;
  const surname = surnameOf(a.employer);
  return surname !== undefined && surname === surnameOf(b.employer);
};

/**
 * Drops an open board job when a board with precedence lists the same opening:
 * same town, level and specialty, and the same doctor's surname in the
 * employer (the boards name the practice after its doctor). Other jobs pass through.
 */
export function dropBoardDuplicates<T extends Job>(jobs: T[]): T[] {
  const rank = (j: Job) => (BOARD_PRECEDENCE as readonly string[]).indexOf(j.company);
  const kept = new Map<string, T[]>(); // by town, the open board jobs already kept
  const dropped = new Set<T>();
  const board = jobs.filter((j) => !j.closedAt && rank(j) >= 0).sort((a, b) => rank(a) - rank(b));
  for (const job of board) {
    const town = job.locations[0] ?? "";
    const others = kept.get(town) ?? [];
    if (others.some((o) => rank(o) < rank(job) && sameOpening(o, job))) dropped.add(job);
    else kept.set(town, [...others, job]);
  }
  return dropped.size ? jobs.filter((j) => !dropped.has(j)) : jobs;
}
