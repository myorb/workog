/**
 * How a medical posting's specialty and career level are read from its title.
 * Kept free of imports, so the Workog MCP server (plugins/workog) can bundle the
 * same rules and read a search like "Kardiologe" or "Oberarzt" the way the
 * pipeline reads a job title. medicine.ts re-exports everything here.
 */

// Checked in order, so the narrower names come before the broad ones they contain
// ("Kinder- und Jugendpsychiatrie" before "Psychiatrie", "Radioonkologie" before "Onkologie",
// "Innere Medizin und Kardiologie" before "Innere Medizin")
const specialtyRules = [
  ["child-psychiatry", /kinder- und jugendpsychiatr|child (and adolescent )?psychiatr/i],
  ["psychosomatic-medicine", /psychosomat/i],
  ["psychiatry", /psychiatr/i],
  ["radiology", /radiolog|nuklearmedizin|nuclear medicine|radioonkolog|strahlenther/i],
  ["cardiology", /kardiolog|cardiolog/i],
  ["oncology", /onkolog|oncolog|h[äa]matolog|ha?ematolog|h[ée]matolog/i],
  ["gastroenterology", /gastroenterolog/i],
  ["emergency-medicine", /notfallmedizin|notarzt|not[äa]rzt|notaufnahme|emergency|urgentiste|urgences|akutmedicin|akuttmedisin/i],
  ["orthopaedics", /orthop[äa]d|unfallchirurg|orthop(a)?edic/i],
  ["surgery", /chirurg|surgeon|surgery/i],
  ["gynaecology", /frauenheilkunde|gyn[äa]kolog|geburtshilfe|gyn(a)?ecolog|gyn[ée]colog|obstetric|obst[ée]tri/i],
  ["paediatrics", /kinder- und jugendmedizin|kinderheilkunde|p[äa]diatr|kinderarzt|kinder[äa]rzt|pa?ediatric|p[ée]diatr|neonatolog|barnmedicin|barnelege/i],
  ["neurology", /neurolog/i],
  ["dermatology", /haut- und geschlecht|dermatolog/i],
  ["ophthalmology", /augenheilkunde|augenarzt|augen[äa]rzt|ophthalmolog/i],
  ["ent", /hals-nasen-ohren|\bhno\b|otolaryngolog|otorhinolaryngolog/i],
  ["urology", /urolog/i],
  ["occupational-medicine", /arbeitsmedizin|betriebsarzt|betriebs[äa]rzt|occupational/i],
  ["public-health", /[öo]ffentliche[ns]? gesundheitswesen|gesundheitsamt|public health/i],
  ["laboratory-medicine", /laboratoriumsmedizin|mikrobiolog|microbiolog|patholog|transfusionsmedizin|hygiene/i],
  ["rehabilitation", /rehabilit|physikalische/i],
  ["anaesthesiology", /an[äa]sthesi|anaesthe|anesthe|anesth[ée]si|an[ae]stesi/i],
  ["general-practice", /allgemeinmedizin|hausarzt|haus[äa]rzt|general practi|\bGP\b|weiterbildungsassistent|g[ée]n[ée]raliste|allm[äa]nmedicin|allmennlege|allmennmedisin|fastlege|huisarts/i],
  ["internal-medicine", /innere medizin|internist|internal medicine|nephrolog|pneumolog|endokrinolog|endocrinolog|diabetolog|rheumatolog|geriatr|g[ée]riatr|angiolog|respiratory|interne medizin|internmedicin|indremedisin/i],
] as const satisfies readonly (readonly [string, RegExp])[];

export const specialties = specialtyRules.map(([slug]) => slug);
export type Specialty = (typeof specialties)[number];

// Head before senior before resident before specialist: "Leitender Oberarzt" is a senior
// post, and "Assistenzarzt/Facharzt" adverts are mostly for residents
const levelRules = [
  ["head", /chefarzt|chef[äa]rzt|chief physician|[äa]rztliche[rn]? (direktor|leiter)|clinical director|medical director|chef de service|m[ée]decin[- ]chef(fe)?(?! de clinique)|primario|verksamhetschef/i],
  ["senior", /oberarzt|ober[äa]rzt|leitende[rn]? arzt|leitende ärztin|senior physician|consultant|m[ée]decin adjoint|chef(fe)?\W{0,3}(ou cheffe )?de clinique|caposervizio|[öo]verl[äa]kare|overlege/i],
  ["resident", /assistenzarzt|assistenz[äa]rzt|weiterbildungsassistent|in weiterbildung|resident|registrar|clinical fellow|foundation (year|doctor)|trainee|\b(st|at)-l[äa]kare|underl[äa]kare|m[ée]decin[- ]assistant|medico assistente|lege i spesialisering|\bLIS\b|arts in opleiding|\baios\b|basisarts/i],
  ["specialist", /facharzt|fach[äa]rzt|specialist|specialty doctor|speciality doctor|associate specialist|sp[ée]cialiste|spesialist/i],
] as const satisfies readonly (readonly [string, RegExp])[];

export const levels = levelRules.map(([slug]) => slug);
export type Level = (typeof levels)[number];

const firstMatch = <T extends string>(rules: readonly (readonly [T, RegExp])[], texts: (string | undefined)[]) => {
  for (const text of texts) {
    if (!text) continue;
    for (const [slug, pattern] of rules) if (pattern.test(text)) return slug;
  }
  return undefined;
};

/** The specialty a posting names, from its title first, then the source's occupation. */
export const specialtyOf = (...texts: (string | undefined)[]): Specialty | undefined => firstMatch(specialtyRules, texts);

/** The career level a posting names, from its title first, then the source's occupation. */
export const levelOf = (...texts: (string | undefined)[]): Level | undefined => firstMatch(levelRules, texts);
