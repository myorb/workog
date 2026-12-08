import type { Salary } from "./schema.ts";

/**
 * Pay stated in a posting's own text, for sources whose feeds have no salary
 * field. US pay-transparency laws put a range in most US postings
 * ("$150,000—$210,000 USD"), and many European ones state one too
 * ("60.000 - 75.000 € brutto jährlich").
 *
 * Only a range with a currency counts, or one figure with both a currency and
 * a unit ("$45 per hour"); a figure must fit its unit, and a range must not be
 * wider than RANGE_RATIO. Anything else is left out rather than guessed:
 * Google drops job markup whose salary is wrong.
 */

const CUR = String.raw`(?:(?:US|CA|C|A|AU|NZ|SG|S|HK|MX)\$|\$|€|£|CHF|USD|EUR|GBP|CAD|AUD|SGD|NZD|PLN|SEK|NOK|DKK|CZK|INR)`;
const NUM = String.raw`\d{1,3}(?:[,.  ' ]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?`;
const DASH = String.raw`\s*(?:-|–|—|to|bis|à)\s*`;
const range = new RegExp(
  String.raw`(${CUR})?\s?(${NUM})\s?([kK])?\s?(${CUR})?${DASH}(${CUR})?\s?(${NUM})\s?([kK])?\s?(${CUR})?(?![\d.,]*\s?(?:m\b|mm\b|million|billion|bn\b|mio|mrd))`,
  "gi",
);
const single = new RegExp(String.raw`(${CUR})\s?(${NUM})\s?([kK])?\s?(${CUR})?(?=\s*(?:/|per|an|a|pro)\s*(?:hour|hr|year|yr|annum|month|stunde|jahr|monat)\b)`, "gi");

const currencies: Record<string, string> = {
  $: "USD", us$: "USD", usd: "USD", ca$: "CAD", c$: "CAD", cad: "CAD", a$: "AUD", au$: "AUD", aud: "AUD",
  nz$: "NZD", nzd: "NZD", sg$: "SGD", s$: "SGD", sgd: "SGD", hk$: "HKD", mx$: "MXN",
  "€": "EUR", eur: "EUR", "£": "GBP", gbp: "GBP", chf: "CHF", pln: "PLN", sek: "SEK", nok: "NOK", dkk: "DKK", czk: "CZK", inr: "INR",
};

const units: [Salary["unit"], RegExp][] = [
  ["HOUR", /\b(?:per|an|a|\/)\s?(?:hour|hr)\b|\bhourly\b|stunde|stundenlohn|\/\s?h\b/i],
  ["MONTH", /\b(?:per|a|\/)\s?month\b|\bmonthly\b|monatlich|pro monat|par mois|\/\s?mo\b/i],
  ["YEAR", /\b(?:per|a|\/)\s?(?:year|yr|annum)\b|\bannual(?:ly)?\b|\byearly\b|j[äa]hrlich|pro jahr|jahresgehalt|\bp\.\s?a\.|par an\b|\bOTE\b|base salary|salary range|pay range/i],
];
/** Plausible figures per unit; outside them a match is more likely a budget, a stipend or a typo */
const bounds: Partial<Record<Salary["unit"], [number, number]>> = {
  HOUR: [7, 500],
  MONTH: [1000, 50_000],
  YEAR: [10_000, 2_000_000],
};
const RANGE_RATIO = 4;

const entities: Record<string, string> = { nbsp: " ", amp: "&", euro: "€", pound: "£", ndash: "–", mdash: "—", dollar: "$", "#36": "$", "#8211": "–", "#8212": "—" };
const plainText = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/&(#?\w+);/g, (m, e: string) => entities[e.toLowerCase()] ?? m)
    .replace(/\s+/g, " ");

function amount(num: string, k: string | undefined): number {
  // "150,000", "60.000", "60 000" and "45.50" / "45,50": a 1–2 digit tail is decimals, groups of 3 are thousands
  const decimals = num.match(/[.,](\d{1,2})$/);
  const whole = (decimals ? num.slice(0, -decimals[0].length) : num).replace(/[^\d]/g, "");
  return (Number(whole) + (decimals ? Number(`0.${decimals[1]}`) : 0)) * (k ? 1000 : 1);
}

function unitNear(text: string, start: number, end: number, min: number, currency: string): Salary["unit"] | undefined {
  const after = text.slice(end, end + 60);
  const around = text.slice(Math.max(0, start - 60), end + 60);
  for (const [unit, re] of units) if (re.test(after)) return unit;
  for (const [unit, re] of units) if (re.test(around)) return unit;
  // a large figure with no unit is a yearly salary, except in currencies where monthly pay runs that high
  return min >= 15_000 && currency !== "INR" ? "YEAR" : undefined;
}

const fits = (s: Salary) => {
  const [lo, hi] = bounds[s.unit] ?? [0, 0];
  return s.min >= lo && s.max <= hi && s.max >= s.min && s.max <= s.min * RANGE_RATIO;
};

export function salaryFromText(html: string): Salary | undefined {
  const text = plainText(html);
  const found: Salary[] = [];
  for (const m of text.matchAll(range)) {
    const [, cur1, num1, k1, cur2, cur3, num2, k2, cur4] = m;
    const code = cur4 ?? cur2 ?? cur1 ?? cur3;
    if (!code) continue;
    const currency = currencies[code.toLowerCase()];
    if (!currency) continue;
    // "$120-150k": the k on the second figure covers both
    let min = amount(num1!, k1);
    const max = amount(num2!, k2);
    if (!k1 && k2 && min < 1000) min *= 1000;
    const unit = unitNear(text, m.index, m.index + m[0].length, min, currency);
    if (unit) found.push({ currency, min, max, unit });
  }
  if (!found.some(fits)) {
    for (const m of text.matchAll(single)) {
      const [, cur1, num, k, cur2] = m;
      const currency = currencies[(cur2 ?? cur1)!.toLowerCase()];
      const value = amount(num!, k);
      const unit = currency && units.find(([, re]) => re.test(text.slice(m.index + m[0].length, m.index + m[0].length + 20)))?.[0];
      if (currency && unit) found.push({ currency, min: value, max: value, unit });
    }
  }
  // the first range is the base pay: postings list variable pay, on-target earnings and other
  // locations' ranges after it, and merging those would overstate it
  return found.find(fits);
}
