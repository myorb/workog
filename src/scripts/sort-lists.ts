// Sort toggle for any list: add `data-sort` to a <ul> or <ol> and it gets two
// buttons above it, "∑" (most first) and "A–Z", that reorder its items in place.
//
// Each <li> may carry `data-label` (text to sort by) and `data-count` (number
// to sort by). Without them the item's text is the label and the last number
// in that text is the count. Button texts come from the list's
// `data-sort-az` and `data-sort-count` attributes; `data-sort-az-title`
// and `data-sort-count-title` are their tooltips.
//
// The last choice is kept in the `list-sort` cookie (a preference, not
// tracking) and applied to every sortable list on every page.
//
// No dependencies; runs once on page load.

type Mode = "az" | "count";

/** lists shorter than this don't get the toggle */
const MIN_ITEMS = 6;

const COOKIE = "list-sort";

function savedMode(): Mode | undefined {
  const value = document.cookie.match(new RegExp(`(?:^|;\\s*)${COOKIE}=(az|count)\\b`))?.[1];
  return value as Mode | undefined;
}

function saveMode(mode: Mode) {
  document.cookie = `${COOKIE}=${mode}; path=/; max-age=31536000; SameSite=Lax`;
}

/** every set-up list, so one click sorts them all */
const sorters: ((mode: Mode) => void)[] = [];

const collator = new Intl.Collator(document.documentElement.lang || undefined, { numeric: true, sensitivity: "base" });

function label(li: HTMLElement): string {
  return (li.dataset.label ?? li.textContent ?? "").trim();
}

function count(li: HTMLElement): number {
  if (li.dataset.count !== undefined) return Number(li.dataset.count) || 0;
  // last number in the text, allowing thousands separators: "Berlin 1,234" → 1234
  const numbers = (li.textContent ?? "").match(/\d[\d.,\s  ]*/g);
  if (!numbers) return 0;
  return Number(numbers[numbers.length - 1].replace(/[^\d]/g, "")) || 0;
}

const compare: Record<Mode, (a: HTMLElement, b: HTMLElement) => number> = {
  az: (a, b) => collator.compare(label(a), label(b)),
  count: (a, b) => count(b) - count(a) || collator.compare(label(a), label(b)),
};

/** which order the list is in already, if either */
function currentMode(items: HTMLElement[]): Mode | undefined {
  const sorted = (mode: Mode) => items.every((li, i) => i === 0 || compare[mode](items[i - 1], li) <= 0);
  if (sorted("count")) return "count";
  if (sorted("az")) return "az";
  return undefined;
}

function setup(list: HTMLElement) {
  const items = [...list.children].filter((el): el is HTMLLIElement => el instanceof HTMLLIElement);
  if (items.length < MIN_ITEMS) return;

  const bar = document.createElement("div");
  bar.className = "sort-toggle";
  bar.setAttribute("role", "group");
  if (list.dataset.sortLabel) bar.setAttribute("aria-label", list.dataset.sortLabel);

  const buttons = (["count", "az"] as const).map((mode) => {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.mode = mode;
    b.textContent = mode === "az" ? (list.dataset.sortAz ?? "A–Z") : (list.dataset.sortCount ?? "∑");
    // the short texts say little alone, so their full meaning goes in the tooltip and to screen readers
    const title = mode === "count" ? list.dataset.sortCountTitle : list.dataset.sortAzTitle;
    if (title) {
      b.title = title;
      b.setAttribute("aria-label", title);
    }
    b.addEventListener("click", () => {
      saveMode(mode);
      for (const sort of sorters) sort(mode);
    });
    bar.append(b);
    return b;
  });

  function mark(mode: Mode | undefined) {
    for (const b of buttons) b.setAttribute("aria-pressed", String(b.dataset.mode === mode));
  }

  function apply(mode: Mode) {
    const lis = [...list.children].filter((el): el is HTMLLIElement => el instanceof HTMLLIElement);
    list.append(...lis.sort(compare[mode]));
    mark(mode);
  }

  list.before(bar);
  sorters.push(apply);
  const saved = savedMode();
  if (saved) apply(saved);
  else mark(currentMode(items));
}

for (const list of document.querySelectorAll<HTMLElement>("ul[data-sort], ol[data-sort]")) setup(list);
