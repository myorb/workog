import { expect, test } from "bun:test";
import { salaryFromText } from "./salary.ts";

test("reads a US pay-transparency range", () => {
  expect(salaryFromText("<p>The typical starting salary range for this role is:</p><p>$65,600—$103,700 USD</p>")).toEqual({ currency: "USD", min: 65600, max: 103700, unit: "YEAR" });
  expect(salaryFromText("<p>Base pay range: $120k - $150k</p>")).toEqual({ currency: "USD", min: 120000, max: 150000, unit: "YEAR" });
  expect(salaryFromText("<p>Pay: $120-150k per year</p>")).toEqual({ currency: "USD", min: 120000, max: 150000, unit: "YEAR" });
  expect(salaryFromText("<p>$27.83 - $54.18 per hour</p>")).toEqual({ currency: "USD", min: 27.83, max: 54.18, unit: "HOUR" });
  expect(salaryFromText("<p>CA$110,000 - CA$140,000</p>")).toEqual({ currency: "CAD", min: 110000, max: 140000, unit: "YEAR" });
});

test("reads European formats and monthly pay", () => {
  expect(salaryFromText("<p>€55.800—€88.300 EUR</p>")).toEqual({ currency: "EUR", min: 55800, max: 88300, unit: "YEAR" });
  expect(salaryFromText("<p>Gehalt 60.000 - 75.000 € brutto jährlich</p>")).toEqual({ currency: "EUR", min: 60000, max: 75000, unit: "YEAR" });
  expect(salaryFromText("<p>Salary € 4.500 – € 5.200 gross per month</p>")).toEqual({ currency: "EUR", min: 4500, max: 5200, unit: "MONTH" });
  expect(salaryFromText("<p>29,000 - 37,250 PLN gross per month</p>")).toEqual({ currency: "PLN", min: 29000, max: 37250, unit: "MONTH" });
});

test("takes the first range, the base pay, over variable pay and OTE after it", () => {
  const html = "<p>Salary range: $94,400—$149,400 USD</p><p>Target Variable range: $94,400—$149,300 USD</p><p>OTE range: $188,800—$298,700 USD</p>";
  expect(salaryFromText(html)).toEqual({ currency: "USD", min: 94400, max: 149400, unit: "YEAR" });
});

test("reads one figure only when it states a unit", () => {
  expect(salaryFromText("<p>Pay starts at $20.35 per hour.</p>")).toEqual({ currency: "USD", min: 20.35, max: 20.35, unit: "HOUR" });
  expect(salaryFromText("<p>A $1,500 learning budget.</p>")).toBeUndefined();
});

test("leaves out what is not pay", () => {
  expect(salaryFromText("<p>We raised $20 - $30 million in 2024.</p>")).toBeUndefined();
  expect(salaryFromText("<p>A $500 - $1,000 home office stipend.</p>")).toBeUndefined();
  expect(salaryFromText("<p>Between 2023 - 2025 we grew.</p>")).toBeUndefined();
  expect(salaryFromText("<p>$50,000 - $500,000 depending on level</p>")).toBeUndefined();
  expect(salaryFromText("<p>No salary here.</p>")).toBeUndefined();
});
