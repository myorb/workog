import { germanLocation, MEDICINE, specialtyOf, stateForName, stateForPostalCode } from "../../src/lib/medicine.ts";
import { sanitizeDescription } from "../../src/lib/normalize.ts";
import { requestStats, sleep } from "./http.ts";
import type { Fetcher } from "./types.ts";

const ORIGIN = "https://dienste.kvb.de";
const API = `${ORIGIN}/boerse/api`;
const PAGE_SIZE = 100;
const MAX_PAGES = 20;
const USER_AGENT = process.env.FETCH_USER_AGENT ?? "workog/0.1 (+https://workog.com/about)";

type Kind = "AD_OFFER_TRAINING_MEDICAL_SPECIALIST" | "AD_OFFER_TRAINING_GENERAL_PRACTITIONER" | "AD_OFFER_COOPERATIVE_PRACTICE";
/** Specialist and GP training posts, and the "Kooperation / Anstellungsstelle" ads of practices hiring doctors. */
const KINDS: Kind[] = ["AD_OFFER_TRAINING_MEDICAL_SPECIALIST", "AD_OFFER_TRAINING_GENERAL_PRACTITIONER", "AD_OFFER_COOPERATIVE_PRACTICE"];
/** "AD_OFFER_TRAINING_MEDICAL_SPECIALIST" → "ad-offer-training-medical-specialist", the API's and the web app's path part */
const uriPart = (kind: string) => kind.toLowerCase().replace(/_/g, "-");

interface Named {
  id: number;
  name: string;
}

/** An ad as the KVB-Börse search API returns it; only the fields used here. */
export interface KvbAd {
  businessId: number;
  kind: Kind;
  status?: string;
  isAnonymous: boolean;
  additionalInfo?: string | null;
  expectedQualification?: string | null;
  dateOfApproval?: string;
  dateOfPublication?: string;
  /** training posts */
  beginDateAssistant?: string;
  /** cooperation ads */
  beginDate?: string;
  fullPartTime?: "FULL_TIME" | "PART_TIME" | "FULL_OR_PART_TIME";
  /** months the trainer is authorised for */
  trainingWarrantDuration?: number;
  isBondedTraining?: boolean;
  speciality?: Named;
  trainingSpeciality?: Named;
  advertisementSpecialities?: Named[];
  /** cooperation ads: what the practice offers */
  isInSurgery?: boolean;
  isActiveInMVZ?: boolean;
  isOfficialDoctor?: boolean;
  isAttendanceBAG?: boolean;
  practiceAddress?: {
    city?: string;
    postalCode?: string;
    street?: string;
    additionalInfo?: string | null;
    district?: Named;
    typeOfPractice?: Named;
  };
  /** null on anonymous ads */
  principal?: { degree?: string | null; firstName?: string | null; secondName?: string | null; homepage?: string | null } | null;
}

/** Keeps the XSRF cookie the API hands out and sends it back as the header Spring expects. */
class Session {
  private cookies = new Map<string, string>();

  private keep(res: Response) {
    for (const c of res.headers.getSetCookie()) {
      const [kv] = c.split(";");
      const i = kv!.indexOf("=");
      this.cookies.set(kv!.slice(0, i), kv!.slice(i + 1));
    }
  }

  private headers(): Record<string, string> {
    const h: Record<string, string> = { "User-Agent": USER_AGENT, Accept: "application/json" };
    if (this.cookies.size) h.Cookie = [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ");
    const xsrf = this.cookies.get("XSRF-TOKEN");
    if (xsrf) h["X-XSRF-TOKEN"] = decodeURIComponent(xsrf);
    return h;
  }

  async start() {
    const res = await fetch(`${API}/users`, { headers: this.headers(), signal: AbortSignal.timeout(30_000) });
    this.keep(res);
    await res.body?.cancel();
    if (!this.cookies.has("XSRF-TOKEN")) throw new Error(`kvb: no XSRF-TOKEN cookie (HTTP ${res.status})`);
  }

  async post<T>(url: string, body: unknown): Promise<T> {
    let last: unknown;
    for (let attempt = 0; attempt <= 3; attempt++) {
      if (attempt) await sleep(1000 * 2 ** (attempt - 1));
      const stats = requestStats.getStore();
      if (stats) stats.requests++;
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { ...this.headers(), "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(30_000),
        });
        this.keep(res);
        if (res.ok) return (await res.json()) as T;
        last = new Error(`HTTP ${res.status} for ${url}`);
        if (res.status < 500 && res.status !== 429) break;
      } catch (err) {
        last = err;
      }
    }
    throw last;
  }
}

async function searchKind(session: Session, kind: Kind): Promise<KvbAd[]> {
  const ads: KvbAd[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const data = await session.post<{ content?: KvbAd[]; totalElements?: number }>(
      `${API}/advertisements/${uriPart(kind)}/filter-requests?page=${page}&size=${PAGE_SIZE}`,
      { kind, radius: 10 },
    );
    const list = data.content ?? [];
    ads.push(...list);
    if (list.length < PAGE_SIZE || ads.length >= (data.totalElements ?? 0)) return ads;
  }
  throw new Error(`kvb: still paging ${kind} after ${MAX_PAGES} pages`);
}

/** Psychotherapists who are not doctors share the board; their specialities say so. */
const NON_DOCTOR = /^(psychologische psychotherapie|kinder- und jugendlichenpsychotherapie)/i;

/** The speciality the ad is for, in the words of the KVB. */
export function specialityName(ad: KvbAd): string | undefined {
  return (ad.trainingSpeciality ?? ad.speciality ?? ad.advertisementSpecialities?.[0])?.name;
}

/** A job we list: named (not anonymous), for a doctor, and for cooperation ads an employment rather than a partnership. */
export function isJobAd(ad: KvbAd): boolean {
  if (ad.isAnonymous || !ad.principal || !ad.practiceAddress?.city) return false;
  if (ad.status && ad.status !== "ONLINE") return false;
  const specialities = [ad.speciality, ad.trainingSpeciality, ...(ad.advertisementSpecialities ?? [])].filter(Boolean) as Named[];
  if (specialities.length && specialities.every((s) => NON_DOCTOR.test(s.name))) return false;
  if (ad.kind === "AD_OFFER_COOPERATIVE_PRACTICE") return Boolean(ad.isInSurgery || (ad.isActiveInMVZ && ad.isOfficialDoctor));
  return true;
}

/** "Hausärztliche Medizin (Allgemeinmedizin, hausärztlich Innere Medizin)" reads as "Allgemeinmedizin" in a title. */
const shortSpeciality = (name: string) =>
  /^(hausärztliche medizin|allgemeinmedizin)/i.test(name) ? "Allgemeinmedizin" : name.replace(/^Chirurgie - /, "").replace(/\s*\(.*\)$/, "");

export function titleOf(ad: KvbAd): string {
  const field = shortSpeciality(specialityName(ad) ?? "Allgemeinmedizin");
  if (ad.kind === "AD_OFFER_COOPERATIVE_PRACTICE") return `Fachärztin/Facharzt ${field} zur Anstellung`;
  return `Weiterbildungsassistent/in ${field}`;
}

const PRACTICE_LABEL: Record<string, string> = {
  Einzelpraxis: "Praxis",
  Berufsausübungsgemeinschaft: "Gemeinschaftspraxis",
  "Überörtliche Berufsausübungsgemeinschaft": "Gemeinschaftspraxis",
  "Teil-Berufsausübungsgemeinschaft": "Gemeinschaftspraxis",
  Praxisgemeinschaft: "Praxisgemeinschaft",
  "Medizinisches Versorgungszentrum": "MVZ",
};

/** "Praxis Dr. med. Thomas Gerlach": the board names the doctor who placed the ad, not the practice. */
export function employerOf(ad: KvbAd): string | undefined {
  const p = ad.principal;
  const name = [p?.degree, p?.firstName, p?.secondName].map((s) => s?.trim()).filter(Boolean).join(" ");
  if (!name) return undefined;
  const type = ad.practiceAddress?.typeOfPractice?.name ?? "";
  return `${PRACTICE_LABEL[type] ?? "Praxis"} ${name}`;
}

const HOURS: Record<string, string> = { FULL_TIME: "Vollzeit", PART_TIME: "Teilzeit", FULL_OR_PART_TIME: "Voll- oder Teilzeit" };
const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const paragraphs = (s: string | null | undefined) =>
  (s ?? "")
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
const germanDate = (iso: string | undefined) => iso?.match(/^(\d{4})-(\d{2})-(\d{2})/)?.slice(1).reverse().join(".");

/** The ad's facts and texts; phone numbers and emails stay on the KVB-Börse. */
export function descriptionOf(ad: KvbAd): string {
  const facts = [
    ["Fachrichtung", specialityName(ad)],
    ["Praxisform", ad.practiceAddress?.typeOfPractice?.name],
    ["Weiterbildungsbefugnis", ad.trainingWarrantDuration ? `${ad.trainingWarrantDuration} Monate` : undefined],
    ["Verbundweiterbildung", ad.isBondedTraining ? "ja" : undefined],
    ["Beschäftigung", ad.fullPartTime ? HOURS[ad.fullPartTime] : undefined],
    ["Beginn", germanDate(ad.beginDateAssistant ?? ad.beginDate)],
  ].filter(([, v]) => v);
  const list = `<ul>${facts.map(([k, v]) => `<li><strong>${k}:</strong> ${escapeHtml(v!)}</li>`).join("")}</ul>`;
  const sections = [
    ["", ad.additionalInfo],
    ["Erwartete Qualifikation", ad.expectedQualification],
    ["Zur Praxis", ad.practiceAddress?.additionalInfo],
  ]
    .filter(([, t]) => t?.trim())
    .map(([h, t]) => (h ? `<h3>${h}</h3>` : "") + paragraphs(t));
  return sanitizeDescription(list + sections.join(""));
}

export const adUrl = (ad: Pick<KvbAd, "kind" | "businessId">) => `${ORIGIN}/boerse/${uriPart(ad.kind)}/${ad.businessId}`;

/** Training posts and jobs in practices from the KV Bayerns' KVB-Börse. */
export const kvb: Fetcher<KvbAd> = {
  name: "kvb",

  async fetch() {
    const session = new Session();
    await session.start();
    const ads: KvbAd[] = [];
    for (const kind of KINDS) ads.push(...(await searchKind(session, kind)));
    return ads.filter(isJobAd);
  },

  normalize(ad, company) {
    const title = titleOf(ad);
    const a = ad.practiceAddress!;
    const state = stateForPostalCode(a.postalCode) ?? stateForName("Bayern");
    const training = ad.kind !== "AD_OFFER_COOPERATIVE_PRACTICE";
    const speciality = specialityName(ad);
    return {
      id: `kvb:${ad.businessId}`,
      originalId: String(ad.businessId),
      company: company.key,
      employer: employerOf(ad),
      title,
      locations: a.city ? [germanLocation(a.city.trim(), state)] : [],
      remote: false,
      department: a.typeOfPractice?.name,
      category: MEDICINE,
      specialty: specialtyOf(speciality, title),
      level: training ? "resident" : "specialist",
      descriptionHtml: descriptionOf(ad),
      applyUrl: adUrl(ad),
      postedAt: ad.dateOfApproval ? new Date(ad.dateOfApproval).toISOString() : ad.dateOfPublication ? new Date(ad.dateOfPublication).toISOString() : undefined,
      source: "kvb",
    };
  },
};
