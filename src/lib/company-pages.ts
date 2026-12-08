/**
 * A company's jobs narrowed by city, technology or both:
 * /companies/nvidia/locations/germany/munich, /companies/nvidia/technologies/javascript,
 * /companies/nvidia/technologies/javascript/germany/munich. Only combinations with open
 * jobs get a page, so the company, city and technology pages link only to these.
 */
import { countTags, getCompanies, getJobsWhere, getOpenJobs, goneToday, Tally, tagsOf } from "./jobs.ts";
import { type City, getCity, getCountry } from "./places.ts";
import { getTechnology, type Technology } from "./technologies.ts";
import { cityLinks, cityUrl, companyCityUrl, companyTechnologyUrl, companyUrl, technologyLinks, technologyUrl } from "./links.ts";
import { countryName, type Lang, t } from "./i18n.ts";
import type { HubProps } from "./role-pages.ts";
import type { CompanyConfig, Job } from "./schema.ts";

/** The company pages a job lists on besides the company's own, each once. */
function pagesOf(job: Job): Set<string> {
  const tags = tagsOf(job);
  const pages = new Set<string>();
  const cities = [...tags.cities].map(getCity).filter((c) => c !== undefined);
  for (const city of cities) pages.add(companyCityUrl(job.company, city.country, city.slug));
  for (const tech of tags.technologies) {
    pages.add(companyTechnologyUrl(job.company, tech));
    for (const city of cities) pages.add(companyTechnologyUrl(job.company, tech, city.country, city.slug));
  }
  return pages;
}

let pageCountsCache: Promise<Tally> | undefined;

/**
 * Every page here with its open-job count ("/companies/nvidia/locations/germany/munich" → 18),
 * computed once per build. The sitemap lists the ones that aren't thin.
 */
export const getCompanyPageCounts = () =>
  (pageCountsCache ??= getOpenJobs().then((jobs) => {
    const counts = new Tally();
    for (const job of jobs) for (const page of pagesOf(job)) counts.add(page, job);
    for (const job of goneToday(jobs)) for (const page of pagesOf(job)) counts.drop(page);
    return counts;
  }));

// a type, not an interface, so it passes as the props of a static path
export type CompanyPage = {
  company: CompanyConfig;
  tech?: Technology;
  city?: City;
};

/** Static paths of `/companies/[company]/[...filters]`: a page for every combination with at least one job */
export async function companyPagePaths() {
  const companies = new Map((await getCompanies()).map((c) => [c.key, c]));
  const paths: { params: { company: string; filters: string }; props: CompanyPage }[] = [];
  for (const path of (await getCompanyPageCounts()).keys()) {
    const [key, kind, ...rest] = path.split("/").slice(2);
    const company = companies.get(key!);
    if (!company) continue;
    // "technologies/<tech>[/<country>/<city>]" or "locations/<country>/<city>"
    const [tech, , city] = kind === "technologies" ? rest : [undefined, ...rest];
    paths.push({
      params: { company: company.key, filters: [kind, ...rest].join("/") },
      props: { company, tech: tech ? getTechnology(tech) : undefined, city: city ? getCity(city) : undefined },
    });
  }
  return paths;
}

/** The page of a combination, as props of RoleHub */
export async function companyPage({ company, tech, city }: CompanyPage, lang: Lang): Promise<HubProps> {
  const m = t(lang);
  const board = !!company.board;
  const filter = { company: company.key };
  const jobs = await getJobsWhere({ ...filter, technology: tech?.slug, city: city?.slug });
  // the same page for every other technology and city, to switch one without losing the other
  const technologies = (await countTags(tech ? await getJobsWhere({ ...filter, city: city?.slug }) : jobs)).technologies;
  const cities = (await countTags(city ? await getJobsWhere({ ...filter, technology: tech?.slug }) : jobs)).cities;
  const here = tech ? companyTechnologyUrl(company.key, tech.slug, city?.country, city?.slug) : companyCityUrl(company.key, city!.country, city!.slug);
  const others = <L extends { href: string }>(links: L[]) => links.filter((l) => l.href !== here);
  const place = city && `${city.name}, ${countryName(getCountry(city.country)!, lang)}`;

  const citySection = {
    heading: m.place.cities,
    links: others(cityLinks(cities, (country, slug) => (tech ? companyTechnologyUrl(company.key, tech.slug, country, slug) : companyCityUrl(company.key, country, slug)))).slice(0, 24),
  };
  const technologySection = {
    heading: m.place.technologies,
    links: others(technologyLinks(technologies, (slug) => companyTechnologyUrl(company.key, slug, city?.country, city?.slug))),
  };

  return {
    title: m.company.titleWith(company.name, board, tech?.name, city?.name),
    description: m.company.descriptionWith(jobs.length, company.name, board, tech?.name, place),
    jobs,
    trail: [
      { name: m.nav.companies, href: "/companies" },
      { name: m.company.title(company.name), href: companyUrl(company.key) },
      ...(tech && city ? [{ name: m.company.titleWith(company.name, board, tech.name), href: companyTechnologyUrl(company.key, tech.slug) }] : []),
    ],
    // the same jobs at every company
    see: tech
      ? { href: technologyUrl(tech.slug, city?.country, city?.slug), label: city ? m.tech.titleIn(tech.name, city.name) : m.tech.title(tech.name) }
      : { href: cityUrl(city!.country, city!.slug), label: m.place.title(city!.name) },
    // the links that narrow the page come first
    sections: city ? [technologySection, citySection] : [citySection, technologySection],
  };
}
