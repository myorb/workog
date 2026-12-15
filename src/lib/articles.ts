/**
 * Articles listed as cards on /info, newest first. Each article is its own
 * page; add one here to put it on the Info page. Titles, summaries and tags
 * are in the info catalogs (src/lib/messages/info), under `articles`.
 */
import type { InfoMessages } from "./messages/info/en.ts";

export interface Article {
  /** the article's entry under `articles` in the info catalogs */
  key: keyof InfoMessages["articles"];
  href: string;
  /** publication date, YYYY-MM-DD */
  date: string;
  /** which card picture to draw, see src/pages/[...lang]/info/index.astro */
  picture: "ai" | "oss" | "market";
}

export const infoUrl = "/info";

export const articles: Article[] = [
  { key: "market", href: "/info/job-market-by-country", date: "2026-12-01", picture: "market" },
  { key: "openSource", href: "/info/open-source", date: "2026-12-01", picture: "oss" },
  { key: "ai", href: "/info/ai", date: "2026-12-01", picture: "ai" },
];

export const articleFor = (href: string) => articles.find((a) => a.href === href);
