/** The bar chart image that goes with a daily LinkedIn draft (scripts/linkedin-daily.ts). */
import { logoMarkup } from "../src/lib/logo.ts";
import { escapeXml, FONT, wrap } from "../src/lib/share-image.ts";

export interface ChartRow {
  label: string;
  value: number;
  /** what is written at the bar's end */
  text: string;
}

export interface Chart {
  title: string;
  subtitle: string;
  rows: ChartRow[];
}

/** LinkedIn's 1.91:1 shape, the same as the monthly report's image */
const W = 1200;
const H = 627;
const LEFT = 80;
const RIGHT = 1120;
/** where the bars start, after the labels; further right when a label needs it */
const PLOT = 350;
const LABEL_MAX = 34;
/** Inter's average width at the label size */
const LABEL_CHAR = 14;
/** room kept for the text at a bar's end */
const VALUE_ROOM = 190;
const TOP = 262;
const BOTTOM = 540;

const TEXT = "#f5f5f4";
const MUTED = "#a8a29e";
// blue and red stay apart for color-blind readers, unlike green and red
const UP = "#3b82f6";
const DOWN = "#ef4444";

/** A bar from the axis, rounded only at its data end */
function bar(axis: number, y: number, width: number, height: number, fill: string, left: boolean): string {
  const w = Math.max(2, width);
  const r = Math.min(4, w / 2);
  const s = left ? -1 : 1;
  const sweep = left ? 0 : 1;
  const end = axis + s * w;
  return `<path d="M${axis} ${y} H${end - s * r} A${r} ${r} 0 0 ${sweep} ${end} ${y + r} V${y + height - r} A${r} ${r} 0 0 ${sweep} ${end - s * r} ${y + height} H${axis} Z" fill="${fill}"/>`;
}

export function chartSvg({ title, subtitle, rows }: Chart): string {
  const text = (x: number, y: number, size: number, fill: string, s: string, weight = 400, anchor = "start") =>
    `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${escapeXml(s)}</text>`;
  const max = Math.max(0, ...rows.map((r) => r.value));
  const min = Math.min(0, ...rows.map((r) => r.value));
  const plot = Math.max(PLOT, LEFT + 24 + LABEL_CHAR * Math.min(LABEL_MAX, Math.max(0, ...rows.map((r) => r.label.length))));
  // drops grow left from the axis and gains right, on one scale; both ends keep room for their text
  const from = min < 0 ? plot + VALUE_ROOM : plot;
  const scale = (RIGHT - VALUE_ROOM - from) / (max - min || 1);
  const axis = Math.round(from - min * scale);
  const step = (BOTTOM - TOP) / Math.max(1, rows.length);
  const height = Math.min(30, step * 0.62);
  const lines = wrap(title, 46, 2);
  const bars = rows.flatMap((r, i) => {
    const y = Math.round(TOP + i * step + (step - height) / 2);
    const mid = y + height / 2 + 9;
    const down = r.value < 0;
    const width = Math.round(Math.abs(r.value) * scale);
    return [
      text(LEFT, mid, 26, TEXT, wrap(r.label, LABEL_MAX, 1)[0] ?? ""),
      bar(axis, y, width, height, down ? DOWN : UP, down),
      text(down ? axis - Math.max(2, width) - 12 : axis + Math.max(2, width) + 12, mid, 24, TEXT, r.text, 700, down ? "end" : "start"),
    ];
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <radialGradient id="glow" cx="1000" cy="100" r="700" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#1e3a8a" stop-opacity="0.55"/>
      <stop offset="1" stop-color="#1e3a8a" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="#0c0a09"/>
  <rect width="${W}" height="${H}" fill="url(#glow)"/>
  ${lines.map((line, i) => text(LEFT, (lines.length > 1 ? 92 : 122) + i * 54, 44, TEXT, line, 700)).join("\n  ")}
  ${text(LEFT, lines.length > 1 ? 200 : 178, 26, MUTED, subtitle)}
  ${min < 0 ? `<line x1="${axis}" y1="${TOP}" x2="${axis}" y2="${BOTTOM}" stroke="${MUTED}" stroke-opacity="0.5"/>` : ""}
  ${bars.join("\n  ")}
  <g transform="translate(${LEFT} 562) scale(0.5625)">${logoMarkup({ variant: "tech" })}</g>
  ${text(LEFT + 48, 589, 26, TEXT, "Workog", 700)}
  ${text(RIGHT, 589, 22, MUTED, "workog.com/analytics", 400, "end")}
</svg>`;
}
