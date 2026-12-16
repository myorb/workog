import { expect, test } from "bun:test";
import { companyFaq, techFaq } from "./faq.ts";
import { locales } from "./locale.ts";
import { faqPage } from "./structured-data.ts";

const tech = {
  name: "Rust",
  total: 120,
  date: "2026-12-16T05:00:00.000Z",
  countries: [{ label: "Germany", count: 70 }, { label: "France", count: 50 }],
  cities: [{ label: "Berlin", count: 40 }, { label: "Paris", count: 30 }, { label: "Munich", count: 20 }, { label: "Lyon", count: 5 }],
  companies: [{ label: "Acme", count: 1200 }],
  remote: 12,
};

test("a technology page answers from its own numbers", () => {
  const items = techFaq("en", tech);
  expect(items.map((i) => i.question)).toEqual([
    "How many Rust jobs are open right now?",
    "Which companies are hiring for Rust?",
    "Where are most Rust jobs?",
    "Are there remote Rust jobs?",
  ]);
  expect(items[0]!.answer).toBe("As of Dec 16, 2026, Workog lists 120 open jobs that ask for Rust, in 2 countries at 1 company. The list is checked every morning.");
  expect(items[1]!.answer).toBe("The most open Rust jobs are at Acme (1,200).");
  expect(items[2]!.answer).toBe("The most open Rust jobs are in Berlin (40), Paris (30), and Munich (20).");
  expect(items[3]!.answer).toBe("Yes. Remote work is offered in 12 of the 120 open Rust jobs.");
});

test("questions without data are left out, and a thin page gets none", () => {
  const noRemote = techFaq("en", { ...tech, remote: 0, date: undefined });
  expect(noRemote).toHaveLength(3);
  expect(noRemote[0]!.answer).toStartWith("Workog lists 120 open jobs");
  expect(techFaq("en", { ...tech, total: 4 })).toEqual([]);
  expect(companyFaq("en", { name: "Acme", total: 3, cities: [], technologies: [], remote: 0 })).toEqual([]);
});

test("every language answers every question in full", () => {
  for (const lang of locales) {
    const items = [...techFaq(lang, tech), ...companyFaq(lang, { name: "Acme", total: 50, date: tech.date, cities: tech.cities, technologies: tech.cities, remote: 3 })];
    expect(items).toHaveLength(9);
    for (const { question, answer } of items) {
      expect(question).toEndWith("?");
      expect(answer).toMatch(/[.!]$/);
      expect(question + answer).not.toMatch(/undefined|NaN|\s{2}/);
    }
  }
});

test("faqPage pairs each question with its answer", () => {
  expect(faqPage([{ question: "Q?", answer: "A." }])).toEqual({
    "@type": "FAQPage",
    mainEntity: [{ "@type": "Question", name: "Q?", acceptedAnswer: { "@type": "Answer", text: "A." } }],
  });
});
