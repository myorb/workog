/**
 * Articles listed as cards on /info, newest first. Each article is its own
 * page (English only); add one here to put it on the Info page.
 */
export interface Article {
  href: string;
  title: string;
  summary: string;
  /** publication date, YYYY-MM-DD */
  date: string;
  tag: string;
  /** which card picture to draw, see src/pages/info.astro */
  picture: "ai" | "oss" | "market";
}

export const infoUrl = "/info";

export const articles: Article[] = [
  {
    href: "/info/job-market-by-country",
    title: "The job market by country: what a month of Workog data shows",
    summary: "Where the open tech jobs and jobs for doctors are, which countries, technologies and specialties grew from November to December 2026, and how much of the growth came from job boards.",
    date: "2026-12-01",
    tag: "Analytics",
    picture: "market",
  },
  {
    href: "/info/open-source",
    title: "Workog is open source",
    summary: "Every fetcher, every count and every page on Workog is on GitHub under the MIT license, along with the daily job data. Here's what's in the repository and how to run it.",
    date: "2026-12-01",
    tag: "Open source",
    picture: "oss",
  },
  {
    href: "/info/ai",
    title: "Connect your AI assistant to Workog",
    summary: "Add Workog's MCP server to Claude, ChatGPT, Cursor or any MCP app, then ask it for jobs in plain words. Free, no account, no key.",
    date: "2026-12-01",
    tag: "AI & MCP",
    picture: "ai",
  },
];

export const articleFor = (href: string) => articles.find((a) => a.href === href);
