import type { Lang } from "../../locale.ts";
import { en, type InfoMessages } from "./en.ts";
import { uk } from "./uk.ts";
import { es } from "./es.ts";
import { de } from "./de.ts";
import { fr } from "./fr.ts";

const catalogs: Record<Lang, InfoMessages> = { en, uk, es, de, fr };

/** The text of the pages under /info, in the page's language */
export const tInfo = (lang: Lang) => catalogs[lang];
