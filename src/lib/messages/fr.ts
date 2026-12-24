import { formatNumber, pluralizer } from "../locale.ts";
import type { Messages } from "./en.ts";

const p = pluralizer("fr");
const n = (x: number) => formatNumber(x, "fr");
const listFormat = new Intl.ListFormat("fr-FR", { type: "conjunction" });
const list = (items: string[]) => listFormat.format(items);

const openJobs = { one: "offre ouverte", other: "offres ouvertes" };
const openPositions = { one: "poste ouvert", other: "postes ouverts" };
const openTechJobs = { one: "offre tech ouverte", other: "offres tech ouvertes" };
const positions = { one: "poste", other: "postes" };
const techCompanies = { one: "entreprise tech", other: "entreprises tech" };
const companies = { one: "entreprise", other: "entreprises" };
const countries = { one: "pays", other: "pays" };
const cities = { one: "ville", other: "villes" };
const days = { one: "jour", other: "jours" };
const practices = { one: "hôpital ou cabinet", other: "hôpitaux et cabinets" };
const signed = (x: number) => (x > 0 ? `+${n(x)}` : x < 0 ? `−${n(-x)}` : n(0));
const insightPeers = {
  companies: techCompanies,
  countries,
  specialties: { one: "spécialité", other: "spécialités" },
  states: { one: "Land allemand", other: "Länder allemands" },
};
const techJobs = (tech: string) => ({ one: `offre ${tech} ouverte`, other: `offres ${tech} ouvertes` });

/** "de Google", "d’Apple" */
const de = (name: string) => (/^[aeiouàâéèêëîïôûœ]/i.test(name) ? `d’${name}` : `de ${name}`);
/** Lower case inside a sentence, except abbreviations such as "ORL" */
const lower = (s: string) => (s === s.toUpperCase() ? s : s.toLowerCase());

// French picks the preposition by the place: "en Allemagne", "au Canada", "aux États-Unis", "à Berlin".
// Countries arrive under their French names (Intl.DisplayNames), German states under their English ones;
// anything else is a city and takes "à".
const placesEn = new Set([
  "Argentine", "Colombie", "Irlande", "Allemagne", "France", "Espagne", "Italie", "Suisse", "Autriche", "Belgique", "Suède",
  "Lituanie", "Pologne", "Roumanie", "Slovénie", "Islande", "Israël", "Arabie saoudite", "Inde", "Corée du Sud", "Chine",
  "Thaïlande", "Malaisie", "Indonésie", "Australie", "Nouvelle-Zélande", "Norvège", "Finlande", "Estonie", "Lettonie",
  "Tchéquie", "Slovaquie", "Hongrie", "Croatie", "Bulgarie", "Grèce",
  "Baden-Württemberg", "Bavaria", "Brandenburg", "Hesse", "Mecklenburg-Western Pomerania", "Lower Saxony",
  "North Rhine-Westphalia", "Rhineland-Palatinate", "Saarland", "Saxony", "Saxony-Anhalt", "Schleswig-Holstein", "Thuringia",
]);
const placesAu = new Set(["Canada", "Mexique", "Brésil", "Chili", "Royaume-Uni", "Portugal", "Luxembourg", "Danemark", "Japon", "Viêt Nam", "Liechtenstein"]);
const placesAux = new Set(["États-Unis", "Pays-Bas", "Émirats arabes unis", "Philippines"]);
const inPlace = (place: string) =>
  placesEn.has(place) ? `en ${place}` : placesAu.has(place) ? `au ${place}` : placesAux.has(place) ? `aux ${place}` : `à ${place}`;
const inEurope = "en Allemagne et ailleurs en Europe";

/** "Au 16 déc. 2026, " before an FAQ answer; nothing without a date */
const asOf = (date?: string) => (date ? `Au ${date}, ` : "");

export const fr = {
  nav: { locations: "Lieux", technologies: "Technologies", companies: "Entreprises", analytics: "Statistiques", remote: "Télétravail", management: "Management" },
  language: "Langue",
  newTab: "(s’ouvre dans un nouvel onglet)",
  // house ad for cvsha.com, the CV builder (src/components/CvshaAd.astro)
  cvshaAd: {
    label: "Publicité",
    title: "Un CV qui se démarque",
    text: "Créez un CV soigné en quelques minutes et adaptez-le à l’offre avec l’IA. Gratuit pour commencer.",
    short: "Vous postulez ? Créez avec l’IA un CV adapté à l’offre.",
    cta: "Créez votre CV sur cvsha.com",
  },
  // house ad for taskek.com, the project management workspace (src/components/TaskekAd.astro)
  taskekAd: {
    label: "Publicité",
    title: "Le travail de votre équipe au même endroit",
    text: "Tableaux Kanban, documents et tableaux blancs dans un même espace, avec un assistant IA qui transforme vos plans en tâches. Gratuit jusqu’à 5 tableaux.",
    cta: "Essayer Taskek gratuitement",
  },
  lastUpdated: "Dernière mise à jour",
  lastCheck: (time: string, sources: number, added: number, closed: number) =>
    `Dernière vérification ${time} : ${p(sources, { one: "source", other: "sources" })}, ${n(added)} nouvelles, ${n(closed)} fermées.`,
  footerNote: "Chaque annonce renvoie à l’offre officielle de l’entreprise ou au site d’emploi qui la publie. C’est là que l’on postule.",
  cookieNotice: "Utiliser des cookies ?",
  cookieLink: "Consentement aux cookies",
  cookieOk: "Accepter",
  cookieNo: "Refuser",
  cookieSettings: "Paramètres des cookies",
  remote: "Télétravail",
  sort: { az: "A–Z", azTitle: "Alphabétique", count: "∑", countTitle: "Le plus d’offres", label: "Trier la liste" },
  seen: (date: string) => `Vue le ${date}`,
  today: {
    badge: "Nouveau",
    newCount: (k: number, more: boolean) => `Nouvelles aujourd’hui : ${n(k)}${more ? "+" : ""}`,
    title: "Nouvelles offres tech aujourd’hui",
    medicineTitle: "Nouvelles offres médicales aujourd’hui",
    link: "Nouvelles aujourd’hui",
    description: (k: number) => `${n(k)} offres tech vues pour la première fois ces dernières 24 heures, les plus récentes d’abord.`,
    medicineDescription: (k: number) => `${n(k)} offres médicales vues pour la première fois ces dernières 24 heures, les plus récentes d’abord.`,
    count: (k: number) => `Vues pour la première fois ces dernières 24 heures : ${n(k)}`,
    none: "Aucune nouvelle offre ces dernières 24 heures.",
    freshTitle: (k: number) => `Nouvelles aujourd’hui : ${n(k)}`,
    goneTitle: (k: number) => `Fermées aujourd’hui : ${n(k)}`,
  },
  via: (board: string) => `via ${board}`,
  moreLocations: (k: number) => `+${n(k)} autres`,
  locationNotListed: "Lieu non indiqué",
  openJobs: (k: number) => p(k, openJobs),
  openPositions: (k: number) => p(k, openPositions),
  showingNewest: (k: number) => `, les ${n(k)} plus récents sont affichés`,
  trend: {
    asOf: (title: string, k: number, date: string) => `${title} : ${p(k, openPositions)} au ${date}`,
    change: (pct: number, d: number) =>
      pct > 0 ? `en hausse de ${n(pct)} % en ${p(d, days)}` : pct < 0 ? `en baisse de ${n(-pct)} % en ${p(d, days)}` : `stable sur ${p(d, days)}`,
    newestShown: (k: number) => `Les ${n(k)} plus récents sont affichés.`,
  },
  latestJobs: "Dernières offres",
  pager: {
    label: "Pages",
    page: (k: number, total: number) => `Page ${n(k)} sur ${n(total)}`,
    titled: (title: string, k: number) => `${title}, page ${n(k)}`,
    prev: "Précédente",
    next: "Suivante",
  },
  job: {
    titleAt: (title: string, employer: string) => `${title} chez ${employer}`,
    description: (title: string, employer: string, where: string, remote: boolean, board?: string) =>
      `${title} chez ${employer} — ${where}${remote ? " (télétravail)" : ""}. ${board ? `Postulez via ${board}.` : `Postulez sur le site carrières officiel ${de(employer)}.`}`,
    closed: (date: string) => `Ce poste a été fermé le ${date} et n’accepte plus de candidatures.`,
    facts: {
      hospital: "Hôpital ou cabinet", location: "Lieu", notListed: "Non indiqué", specialty: "Spécialité", level: "Niveau de carrière",
      salary: "Salaire", occupation: "Métier", posted: "Publiée", listedOn: "Publiée sur", company: "Entreprise", employmentType: "Type de contrat", team: "Équipe",
    },
    applyVia: (board: string) => `Postuler via ${board}`,
    applyEmployer: "Postuler sur le site de l’employeur",
    applyOn: (company: string) => `Postuler sur le site ${de(company)}`,
    applyOnBoard: (board: string) => `Postuler sur ${board}`,
    noDescription: "La description complète se trouve dans l’offre d’origine.",
    moreSpecialty: (specialty: string) => `Plus d’offres en ${lower(specialty)}`,
    moreMedicalIn: (area: string) => `Plus d’offres médicales ${inPlace(area)}`,
    browseSimilar: "Offres similaires",
    moreAt: (category: string | undefined, company: string, board: boolean) => `Plus d’offres${category ? ` ${category}` : ""} ${board ? "sur" : "chez"} ${company}`,
    allAt: (count: number, company: string, board: boolean) => `Les ${n(count)} offres ${board ? "sur" : "chez"} ${company}`,
    moreRemote: "Plus d’offres en télétravail",
    moreIn: (place: string) => `Plus d’offres ${inPlace(place)}`,
    salaryUnits: { HOUR: "par heure", DAY: "par jour", WEEK: "par semaine", MONTH: "par mois", YEAR: "par an" },
    glanceTitle: "En bref",
    glance: {
      posted: (employer: string, date: string) => `${employer} a publié cette offre le ${date}.`,
      openToday: "Elle a été publiée aujourd’hui.",
      openFor: (d: number) => `Elle est ouverte depuis ${p(d, days)}.`,
      firstFound: (date: string) => `Workog a trouvé cette offre le ${date} et vérifie chaque matin qu’elle est toujours ouverte.`,
      names: (items: string[]) => `L’offre mentionne ${list(items)}.`,
      pay: (salary: string) => `Elle indique le salaire : ${salary}.`,
      noPay: "Elle n’indique pas le salaire.",
      employerJobs: (name: string, count: number, doctors: boolean, change?: { pct: number; days: number }) =>
        `${name} a ${p(count, openJobs)}${doctors ? " pour médecins" : ""} sur Workog${
          change ? (change.pct === 0 ? `, à peu près autant qu’il y a ${p(change.days, days)}` : `, ${n(Math.abs(change.pct))} % de ${change.pct > 0 ? "plus" : "moins"} qu’il y a ${p(change.days, days)}`) : ""
        }.`,
      nearby: (count: number, kind: { specialty?: string; medical: boolean }, where: string) =>
        `Workog recense ${p(count, openJobs)}${kind.specialty ? ` en ${lower(kind.specialty)}` : kind.medical ? " pour médecins" : ""} ${inPlace(where)}.`,
    },
  },
  companiesHiring: "Entreprises qui recrutent",
  relatedTechnologies: "Technologies associées",
  allCompanies: "Toutes les entreprises →",
  allTechnologies: "Toutes les technologies →",
  allLocations: "Tous les lieux →",
  allRemote: "Toutes les offres en télétravail →",
  categories: {
    executive: "Direction générale",
    management: "Management",
    data: "Données",
    design: "Design",
    engineering: "Ingénierie",
    finance: "Finance",
    legal: "Juridique",
    marketing: "Marketing",
    operations: "Opérations",
    people: "Ressources humaines",
    product: "Produit",
    sales: "Vente",
    support: "Support",
    medicine: "Médecine",
    other: "Autres",
  },
  chartRange: (unit: string, from: string, to: string) => `${unit} du ${from} au ${to}`,
  shareOf: (label: string, pct: string, total: number) => `${label} : ${pct} sur ${n(total)}`,

  home: {
    description: (j: number, c: number) =>
      `${p(j, openJobs)} dans ${p(c, techCompanies)}, actualisées chaque jour depuis les sites carrières officiels.`,
    heading: "Offres ouvertes dans les grandes entreprises tech",
    summary: (j: number, c: number) => `${p(j, openPositions)} dans ${p(c, companies)}, actualisés chaque jour.`,
    topCompanies: "Principales entreprises",
    technologies: "Technologies",
    locations: "Lieux",
    employment: "Type de contrat",
    remote: "Emplois en télétravail",
    popular: "Populaires",
  },
  sections: { label: "Rubriques", tech: "Emplois tech", medicine: "Emplois médicaux", techShort: "Tech", medicineShort: "Médecine", info: "Infos", infoShort: "Infos" },
  start: {
    heroHeading: "Uniquement des offres encore ouvertes",
    heroLive: "Ouvertes en ce moment",
    heroSplit: (t: number, d: number) => `${n(t)} tech · ${n(d)} médecine`,
    analyticsBrowse: "Voir les statistiques tech →",
    openLastDays: (days: number) => `Offres ouvertes sur les ${days} derniers jours`,
    analyticsCountries: "Pays",
    analyticsSpecialties: "Spécialités",
    analyticsMedicineBrowse: "Rapport sur l’emploi médical →",
    description: (t: number, d: number) => `${p(t, openJobs)} dans les grandes entreprises tech et ${p(d, positions)} pour médecins, actualisés chaque jour depuis les employeurs.`,
    tech: "Tech",
    techHeading: "Travaillez dans les grandes entreprises tech",
    techBrowse: "Voir toutes les offres tech →",
    medicine: "Médecine",
    medicineHeading: "Emplois pour médecins",
    medicineBrowse: "Voir toutes les offres médicales →",
    allTechnologies: "Toutes les technologies",
    allLocations: "Tous les lieux",
    allSpecialties: "Toutes les spécialités",
    ai: {
      label: "IA",
      heading: "Demandez à votre IA de trouver l’emploi",
      text: "Collez ce prompt dans Claude, ChatGPT, Cursor ou une autre application d’IA. Elle se connecte à Workog et cherche pour vous parmi toutes les offres ouvertes. Gratuit, sans compte.",
      prompt: (mcp: string, setup: string) =>
        `Utilise le serveur MCP de Workog (${mcp}) pour m’aider à trouver un emploi.\n\nS’il n’est pas encore connecté, connecte-le d’abord. C’est gratuit et sans inscription. Étapes de configuration pour chaque outil d’IA : ${setup}\n\nDemande-moi ensuite le poste, le niveau et le lieu que je recherche, cherche parmi les offres ouvertes et montre-moi les meilleures avec les liens pour postuler.`,
      copy: "Copier le prompt",
      copied: "Copié",
      setup: "Configuration pour chaque application →",
    },
  },
  medicine: {
    nav: { specialties: "Spécialités", locations: "Lieux", levels: "Niveaux", hospitals: "Hôpitaux" },
    title: "Emplois médicaux",
    description: (k: number, e: number) => `${p(k, openPositions)} pour médecins dans ${p(e, practices)} ${inEurope}, actualisés chaque jour.`,
    heading: "Postes ouverts pour médecins",
    summary: (k: number, e: number) => `${p(k, openPositions)} dans ${p(e, practices)}, actualisés chaque jour.`,
    source: "Les offres médicales proviennent de services publics de l’emploi (Bundesagentur für Arbeit, EURES, NHS Jobs, Arbetsförmedlingen et job-room.ch) et des sites carrières de groupes hospitaliers comme Helios, Asklepios, Sana et Schön Klinik. Chaque annonce renvoie à l’offre d’origine.",
    popular: "Populaires",
    bySpecialty: "Par spécialité",
    byCountry: "Par pays",
    byState: "Par Land allemand",
    byLevel: "Par niveau",
    topCities: "Principales villes",
    employers: "Hôpitaux et cabinets qui recrutent",
    allSpecialties: "Toutes les spécialités →",
    allLocations: "Tous les lieux →",
    filters: {
      specialty: "Spécialité",
      location: "Lieu",
      level: "Niveau",
      allOf: (state: string) => `Partout ${inPlace(state)}`,
      fewer: (left: string) => `Aucune offre ne correspond à tous ces critères pour l’instant ; celui-ci est donc ignoré : ${left}.`,
      fields: { level: "niveau", city: "ville", location: "lieu" },
    },
    near: {
      nav: "Près d’une ville",
      title: "Emplois pour médecins près d’une ville",
      description: "Postes ouverts pour médecins dans un rayon de 10 à 100 km autour de n’importe quelle ville d’Allemagne et d’Europe, les plus proches d’abord.",
      intro: "Choisissez une ville et une distance pour voir les offres médicales des environs, les plus proches d’abord.",
      town: "Ville",
      townPlaceholder: "p. ex. München",
      radius: "Distance",
      within: (km: number) => `à moins de ${km} km`,
      exact: "Ce lieu uniquement",
      anyLevel: "Tous",
      submit: "Rechercher",
      pickTown: "Choisissez une ville dans la liste.",
      noTowns: "Aucune ville ne correspond",
      loading: "Chargement des offres…",
      failed: "Les offres n’ont pas pu être chargées. Veuillez réessayer.",
      found: "%s à moins de %km km de %town",
      jobs: openJobs,
      none: "Aucune offre ouverte à cette distance pour l’instant. Essayez une distance plus grande.",
      more: "Afficher plus",
      away: "à %s km",
      inTown: "sur place",
      note: "Distances à vol d’oiseau depuis le centre de chaque ville. Les offres qui n’indiquent que leur région sont comptées depuis sa ville principale. Données géographiques : GeoNames (CC BY 4.0) et Eurostat NUTS (© EuroGeographics).",
    },
    specialties: {
      "internal-medicine": "Médecine interne",
      "general-practice": "Médecine générale",
      psychiatry: "Psychiatrie",
      "psychosomatic-medicine": "Médecine psychosomatique",
      "child-psychiatry": "Pédopsychiatrie",
      radiology: "Radiologie",
      cardiology: "Cardiologie",
      oncology: "Oncologie",
      gastroenterology: "Gastro-entérologie",
      "emergency-medicine": "Médecine d’urgence",
      orthopaedics: "Orthopédie",
      surgery: "Chirurgie",
      gynaecology: "Gynécologie",
      paediatrics: "Pédiatrie",
      neurology: "Neurologie",
      dermatology: "Dermatologie",
      ophthalmology: "Ophtalmologie",
      ent: "ORL",
      urology: "Urologie",
      "occupational-medicine": "Médecine du travail",
      "public-health": "Santé publique",
      "laboratory-medicine": "Biologie médicale",
      rehabilitation: "Médecine de réadaptation",
      anaesthesiology: "Anesthésie",
    } as Record<string, string>,
    levels: {
      resident: "Interne (Assistenzarzt)",
      specialist: "Médecin spécialiste (Facharzt)",
      senior: "Chef de clinique (Oberarzt)",
      head: "Chef de service (Chefarzt)",
    } as Record<string, string>,
    specialtiesTitle: "Emplois médicaux par spécialité",
    specialtiesDescription: (k: number) => `Offres médicales ouvertes dans ${p(k, { one: "spécialité", other: "spécialités" })}, de la médecine interne à la radiologie. Actualisées chaque jour.`,
    specialtyTitle: (s: string) => `Emplois en ${lower(s)}`,
    specialtyTitleIn: (s: string, place: string) => `Emplois en ${lower(s)} ${inPlace(place)}`,
    specialtyDescription: (k: number, s: string) => `${p(k, openPositions)} en ${lower(s)} pour médecins ${inEurope}. Actualisés chaque jour.`,
    specialtyDescriptionIn: (k: number, s: string, place: string) => `${p(k, openPositions)} en ${lower(s)} pour médecins ${inPlace(place)}. Actualisés chaque jour.`,
    levelsTitle: "Emplois médicaux par niveau",
    levelsDescription: "Postes ouverts pour internes, médecins spécialistes, chefs de clinique et chefs de service. Actualisés chaque jour.",
    levelTitle: (l: string) => `Emplois : ${l}`,
    levelDescription: (k: number, l: string) => `${l} : ${p(k, openPositions)} ${inEurope}. Actualisés chaque jour.`,
    levelTitleIn: (l: string, s: string | undefined, place: string | undefined) => `Emplois : ${l}${s ? `, ${lower(s)}` : ""}${place ? ` ${inPlace(place)}` : ""}`,
    levelDescriptionIn: (k: number, l: string, s: string | undefined, place: string | undefined) =>
      `${l} : ${p(k, openPositions)}${s ? ` en ${lower(s)}` : ""} ${place ? inPlace(place) : inEurope}. Actualisés chaque jour.`,
    allLevels: "Tous les niveaux →",
    otherLevels: "Autres niveaux",
    locationsTitle: "Emplois médicaux par lieu",
    locationsDescription: (c: number) => `Offres médicales ouvertes dans ${p(c, countries)} d’Europe, par Land allemand et par ville. Actualisées chaque jour.`,
    placeTitle: (place: string) => `Emplois médicaux ${inPlace(place)}`,
    placeDescription: (k: number, place: string) => `${p(k, openPositions)} pour médecins ${inPlace(place)}. Actualisés chaque jour.`,
    countries: "Pays",
    germanStates: "Länder allemands",
    states: "Länder",
    cities: "Villes",
    hospitalsTitle: "Hôpitaux et cabinets qui recrutent des médecins",
    hospitalsDescription: (k: number) => `Emplois pour médecins dans ${p(k, practices)} ${inEurope}, avec le nombre d’offres à jour. Actualisé chaque jour.`,
    hospitalGroups: "Groupes hospitaliers",
    hospitalsList: "Hôpitaux et cabinets",
    hospitalTitle: (h: string) => `Emplois pour médecins chez ${h}`,
    hospitalDescription: (k: number, h: string) => `${p(k, openJobs)} pour médecins chez ${h}. Actualisées chaque jour.`,
    groupHospitals: (g: string) => `Hôpitaux du groupe ${g}`,
    partOf: "Fait partie de",
    hospitalsNote: (k: number) => `Les hôpitaux et cabinets ayant moins de ${k} offres ouvertes ne sont nommés que dans leurs annonces.`,
    allHospitals: "Tous les hôpitaux →",
    none: "Aucun poste ouvert pour l’instant.",
  },
  filters: {
    title: "Filtres",
    technology: "Technologie",
    location: "Lieu",
    workMode: "Mode de travail",
    employment: "Type de contrat",
    any: "Tous",
    anywhere: "Partout",
    searchPlaces: "Rechercher un lieu",
    noPlaces: "Aucun lieu ne correspond",
    allOf: (country: string) => `Partout ${inPlace(country)}`,
    submit: "Voir les offres",
    clear: "Effacer",
    employmentAlone: "Le type de contrat ne peut pas encore être combiné avec d’autres filtres.",
    remoteTechLocation: "Le télétravail ne peut pas encore être combiné avec une technologie et un lieu.",
    remoteCity: "Les offres en télétravail se filtrent par pays, pas par ville.",
    remoteNone: "Aucune offre en télétravail dans ce pays pour l’instant.",
    role: "Fonction",
    management: "Management",
    marketing: "Marketing",
    roleAlone: "Une fonction ne peut pas encore être combinée avec une technologie ou un type de contrat.",
    roleCity: "Cette recherche se filtre par pays, pas par ville.",
    roleNone: "Aucune offre pour cette fonction dans ce lieu pour l’instant.",
    executiveRemote: "La direction générale ne peut pas encore être combinée avec le télétravail.",
  },
  companies: {
    title: "Entreprises",
    description: (k: number) => `Offres ouvertes dans ${p(k, techCompanies)}, avec le nombre d’offres à jour.`,
  },
  company: {
    title: (name: string) => `Emplois chez ${name}`,
    description: (k: number, name: string, cats: string[]) =>
      `${p(k, openJobs)} chez ${name}${cats.length ? ` : ${cats.join(", ")} et plus` : ""}. Actualisées chaque jour.`,
    none: "Aucun poste ouvert pour l’instant.",
    titleWith: (name: string, board: boolean, tech?: string, place?: string) =>
      `${tech ? `Emplois ${tech}` : "Emplois"} ${board ? "sur" : "chez"} ${name}${place ? ` ${inPlace(place)}` : ""}`,
    descriptionWith: (k: number, name: string, board: boolean, tech?: string, place?: string) =>
      `${p(k, tech ? techJobs(tech) : openJobs)} ${board ? "sur" : "chez"} ${name}${place ? ` ${inPlace(place)}` : ""}. Actualisées chaque jour.`,
  },
  locations: {
    title: "Emplois par lieu",
    description: (co: number, ci: number) => `Offres tech ouvertes dans ${p(co, countries)} et ${p(ci, cities)}, actualisées chaque jour.`,
    countries: "Pays",
    topCities: "Principales villes",
  },
  place: {
    roles: "Par fonction",
    title: (place: string) => `Emplois ${inPlace(place)}`,
    countryDescription: (k: number, country: string) =>
      `${p(k, openTechJobs)} ${inPlace(country)}, postes en télétravail compris. Actualisées chaque jour.`,
    cityDescription: (k: number, place: string) => `${p(k, openTechJobs)} ${inPlace(place)}. Actualisées chaque jour.`,
    cities: "Villes",
    technologies: "Technologies",
  },
  employment: {
    label: "Type de contrat",
    types: { "full-time": "Temps plein", "part-time": "Temps partiel", contract: "Contrat temporaire", internship: "Stage" },
    title: "Emplois par type de contrat",
    description: (names: string[]) => `Offres tech ouvertes par type de contrat : ${names.join(", ")}. Actualisées chaque jour.`,
    typeTitle: (type: string) => `Emplois : ${type.toLowerCase()}`,
    typeDescription: (k: number, type: string, co: number) =>
      `${type} : ${p(k, openJobs)} dans les grandes entreprises tech, dans ${p(co, countries)}. Actualisées chaque jour.`,
    none: (type: string) => `${type} : aucun poste ouvert pour l’instant.`,
  },
  marketingJobs: {
    title: "Emplois en marketing",
    titleIn: (place: string) => `Emplois en marketing ${inPlace(place)}`,
    description: (k: number, c: number) => `${p(k, { one: "offre marketing ouverte", other: "offres marketing ouvertes" })} dans ${p(c, techCompanies)} : marque, growth, contenu, performance et communication, actualisées chaque jour.`,
    countryDescription: (k: number, place: string) => `${p(k, { one: "offre marketing ouverte", other: "offres marketing ouvertes" })} ${inPlace(place)} dans les grandes entreprises tech : marque, growth, contenu et communication. Actualisées chaque jour.`,
    byCountry: "Par pays",
    byCity: "Par ville",
    more: "Plus d’offres en marketing",
    remoteTitle: "Emplois en marketing en télétravail",
    remoteTitleIn: (place: string) => `Emplois en marketing en télétravail ${inPlace(place)}`,
    remoteDescription: (k: number, place?: string) => `${p(k, { one: "offre marketing ouverte en télétravail", other: "offres marketing ouvertes en télétravail" })}${place ? ` ${inPlace(place)}` : ""} dans les grandes entreprises tech. Actualisées chaque jour.`,
  },
  managementJobs: {
    title: "Emplois en management",
    titleIn: (place: string) => `Emplois en management ${inPlace(place)}`,
    description: (k: number, c: number) => `${p(k, { one: "offre ouverte en management ou direction générale", other: "offres ouvertes en management et direction générale" })} dans ${p(c, techCompanies)}, actualisées chaque jour.`,
    countryDescription: (k: number, place: string) => `${p(k, { one: "offre ouverte en management", other: "offres ouvertes en management" })} ${inPlace(place)} dans les grandes entreprises tech. Actualisées chaque jour.`,
    byCountry: "Par pays",
    byCity: "Par ville",
    more: "Plus d’offres en management",
    remoteTitle: "Emplois en management en télétravail",
    remoteTitleIn: (place: string) => `Emplois en management en télétravail ${inPlace(place)}`,
    remoteDescription: (k: number, place?: string) => `${p(k, { one: "offre ouverte en management en télétravail", other: "offres ouvertes en management en télétravail" })}${place ? ` ${inPlace(place)}` : ""} dans les grandes entreprises tech. Actualisées chaque jour.`,
    executiveTitle: "Emplois de direction générale",
    executiveTitleIn: (place: string) => `Emplois de direction générale ${inPlace(place)}`,
    executiveDescription: (k: number, place?: string) => `${p(k, { one: "offre ouverte de direction générale", other: "offres ouvertes de direction générale" })}${place ? ` ${inPlace(place)}` : ""} dans les grandes entreprises tech : directeurs généraux, présidents, dirigeants et fondateurs. Actualisées chaque jour.`,
  },
  remoteJobs: {
    title: "Emplois en télétravail",
    titleIn: (place: string) => `Emplois en télétravail ${inPlace(place)}`,
    countryDescription: (k: number, place: string) => `${p(k, { one: "offre ouverte en télétravail", other: "offres ouvertes en télétravail" })} ${inPlace(place)} dans les grandes entreprises tech. Actualisées chaque jour.`,
    description: (k: number, c: number) => `${p(k, { one: "offre ouverte en télétravail", other: "offres ouvertes en télétravail" })} dans ${p(c, techCompanies)}, actualisées chaque jour.`,
    byCountry: "Par pays",
    tech: (tech: string) => `Emplois ${tech} en télétravail`,
    techDescription: (k: number, tech: string) =>
      `${p(k, { one: `offre ${tech} ouverte en télétravail`, other: `offres ${tech} ouvertes en télétravail` })} dans les grandes entreprises tech. Actualisées chaque jour.`,
    techNone: (tech: string) => `Aucun poste ${tech} ouvert en télétravail pour l’instant.`,
  },
  technologies: {
    title: "Emplois par technologie",
    description: (names: string[]) => `Offres ouvertes pour développeurs : ${names.join(", ")} et plus, actualisées chaque jour.`,
  },
  tech: {
    title: (tech: string) => `Emplois ${tech}`,
    titleIn: (tech: string, place: string) => `Emplois ${tech} ${inPlace(place)}`,
    description: (k: number, tech: string, co: number) =>
      `${p(k, techJobs(tech))} dans les grandes entreprises tech, dans ${p(co, countries)}. Actualisées chaque jour.`,
    countryDescription: (k: number, tech: string, country: string) =>
      `${p(k, techJobs(tech))} ${inPlace(country)}, postes en télétravail compris. Actualisées chaque jour.`,
    cityDescription: (k: number, tech: string, place: string) => `${p(k, techJobs(tech))} ${inPlace(place)}. Actualisées chaque jour.`,
    byCountry: "Par pays",
    topCities: "Principales villes",
    none: (tech: string) => `Aucun poste ${tech} ouvert pour l’instant.`,
    noneIn: (tech: string, place: string) => ({
      before: `Aucun poste ${tech} ${inPlace(place)} pour l’instant. Les annonces sont actualisées chaque jour ; en attendant, consultez `,
      link: `toutes les offres ${inPlace(place)}`,
      after: ".",
    }),
    worldwide: (tech: string) => `Dernières offres ${tech} dans le monde`,
    elsewhere: (tech: string, country: string) => `Emplois ${tech} ailleurs ${inPlace(country)}`,
  },
  reports: {
    nav: "Rapports",
    title: "Rapports sur l’emploi",
    description: "Rapports mensuels sur les offres ouvertes dans les grandes entreprises tech et pour les médecins en Europe, établis à partir d’un comptage quotidien de chaque offre ouverte.",
    intro: "Chaque mois a une page permanente par rubrique. Les chiffres viennent d’un comptage de toutes les offres ouvertes à la fin de chaque journée UTC. Un mois en cours est actualisé chaque jour ; une fois terminé, sa page ne change plus.",
    tech: "Emploi tech",
    medicine: "Marché de l’emploi médical",
    inProgress: "en cours",
    techTitle: (month: string) => `Emploi tech : ${month}`,
    techDescription: (k: number, c: number, month: string) =>
      `${p(k, openJobs)} dans ${p(c, techCompanies)} en ${month}, par entreprise, fonction, technologie et pays, avec l’évolution sur le mois.`,
    medicineTitle: (month: string) => `Marché de l’emploi médical : ${month}`,
    medicineDescription: (k: number, month: string) =>
      `${p(k, openJobs)} pour médecins en ${month}, par spécialité, niveau, pays, Land allemand et hôpital, avec l’évolution sur le mois.`,
    period: (from: string, to: string, complete: boolean) =>
      complete ? `Période : du ${from} au ${to}.` : `Mois en cours : du ${from} au ${to}. Actualisé chaque jour jusqu’à la fin du mois.`,
    clipped: (date: string) => `Des sources ont été ajoutées ou retirées avant le ${date} ; les évolutions sont donc mesurées à partir de ce jour.`,
    findings: "Points clés",
    techTotal: (k: number, c: number, date: string) => `À la fin du ${date}, les ${p(c, techCompanies)} suivies par Workog avaient ${p(k, openJobs)}`,
    medicineTotal: (k: number, c: number, date: string) => `À la fin du ${date}, Workog recensait ${p(k, openJobs)} pour médecins dans ${p(c, countries)}`,
    changeFrom: (pct: number, from: number, date: string) =>
      pct > 0 ? `, soit ${n(pct)} % de plus que le ${date} (${n(from)}).` : pct < 0 ? `, soit ${n(-pct)} % de moins que le ${date} (${n(from)}).` : `, sans changement depuis le ${date}.`,
    leaders: (items: { label: string; count: number }[]) =>
      `${items[0]!.label} avait le plus d’offres ouvertes (${n(items[0]!.count)})${items.length > 1 ? `, devant ${list(items.slice(1).map((i) => `${i.label} (${n(i.count)})`))}` : ""}.`,
    largestFunction: (label: string, pct: number) => `La plus grande fonction était « ${label} », avec ${n(pct)} % des offres ouvertes.`,
    topTechnologies: (items: { label: string; count: number }[]) =>
      `Les technologies les plus demandées étaient ${list(items.map((i) => `${i.label} (${n(i.count)})`))}.`,
    remoteShare: (pct: number) => `${n(pct)} % des offres ouvertes étaient en télétravail.`,
    topCountry: (label: string, pct: number) => `${label} : ${n(pct)} % des offres ouvertes.`,
    germany: (k: number, pct: number, state: string, sk: number) =>
      `L’Allemagne en comptait ${n(k)} (${n(pct)} %) ; le Land qui en avait le plus était ${state} (${n(sk)}).`,
    levelShares: (items: { label: string; pct: number }[]) =>
      `Parmi les offres qui indiquent un niveau : ${list(items.map((i) => `${i.label} ${n(i.pct)} %`))}.`,
    topGroup: (label: string, k: number) => `${label} était le groupe hospitalier avec le plus d’offres ouvertes (${n(k)}).`,
    grew: (label: string, k: number) => `Plus forte hausse : ${label}, +${n(k)} offres ouvertes.`,
    shrank: (label: string, k: number) => `Plus forte baisse : ${label}, −${n(k)} offres ouvertes.`,
    open: "Offres ouvertes",
    change: (date: string) => `Évolution depuis le ${date}`,
    hospitals: "Hôpitaux et groupes hospitaliers avec le plus d’offres ouvertes",
    method: "Méthode de mesure",
    techMethod:
      "Une fois par jour, Workog récupère toutes les offres ouvertes sur le site carrières officiel de chaque entreprise suivie et compte celles qui sont ouvertes à la fin de la journée UTC. Une offre compte dans chaque technologie que nomme sa description et dans chaque pays qu’elle indique. Les évolutions comparent le dernier jour du mois au dernier jour avant le début du mois.",
    medicineMethod:
      "Une fois par jour, Workog récupère les offres pour médecins auprès de services publics de l’emploi (Bundesagentur für Arbeit, EURES, NHS Jobs, Arbetsförmedlingen, job-room.ch) et des sites carrières des groupes hospitaliers, et compte celles qui sont ouvertes à la fin de la journée UTC. La spécialité et le niveau sont lus dans l’intitulé du poste ; les offres qui n’indiquent ni l’un ni l’autre ne comptent que dans le total. Les évolutions comparent le dernier jour du mois au dernier jour avant le début du mois.",
    dailyHistory: "Chiffres jour par jour →",
    cite: "Citer ce rapport",
    citeAs: (title: string, url: string, date: string) => `Workog, « ${title} », ${url}, données au ${date}.`,
    earlier: "← Mois précédent",
    later: "Mois suivant →",
    all: "Tous les rapports →",
    latest: "Rapport mensuel →",
  },
  analytics: {
    title: "Statistiques",
    description: (k: number) =>
      `Le recrutement en un coup d’œil : ${p(k, openJobs)} par fonction, entreprise, technologie et lieu, actualisées chaque jour.`,
    snapshot: (k: number) => `Aperçu de ${p(k, openPositions)}`,
    updated: "mis à jour",
    openJobs: "Offres ouvertes",
    companiesHiring: "Entreprises qui recrutent",
    remote: "Télétravail",
    latestRun: "Dernière exécution",
    trends: "Tendances",
    openOverTime: "Offres ouvertes au fil du temps",
    openJobsUnit: "offres ouvertes",
    newVsClosed: "Nouvelles et fermées par semaine",
    new: "Nouvelles",
    closed: "Fermées",
    weekTitle: (week: string, nw: number, cl: number) => `Semaine du ${week} : ${n(nw)} nouvelles, ${n(cl)} fermées`,
    trendsPending: (min: number, k: number, since?: string) =>
      `Les graphiques de tendances apparaissent dès qu’il y a ${p(min, days)} d’historique (${p(k, days)} pour l’instant${since ? `, depuis le ${since}` : ""}).`,
    byFunction: "Offres par fonction",
    byCompany: "Offres par entreprise",
    topTechnologies: "Principales technologies",
    topCountries: "Principaux pays",
    topCities: "Principales villes",
    postedHeading: "Quand les postes ouverts ont été publiés",
    medianAge: (d: number) => `Ancienneté médiane : ${p(d, days)}.`,
    postedEarlier: (k: number) => `${p(k, positions)} publiés plus tôt.`,
    undated: (k: number) => `${p(k, positions)} sans date de publication.`,
    postedTitle: (label: string, k: number) => `${label} : ${p(k, openPositions)} publiés`,
    remoteByFunction: "Part du télétravail par fonction",
    changeSince: (date: string) => `Ce qui a changé depuis le ${date}`,
    growing: "En hausse",
    shrinking: "En baisse",
    noChange: "Aucun changement.",
    moverTitle: (label: string, from: number, to: number) => `${label} : ${n(from)} → ${n(to)} offres ouvertes`,
    byEmployment: "Offres par type de contrat",
    remoteShareOverTime: "Part du télétravail au fil du temps",
    remoteShareUnit: "télétravail",
    functionsOverTime: "Offres ouvertes par fonction",
    historyLink: "Historique quotidien →",
    history: {
      title: "Historique des statistiques",
      description: (k: number, since: string) => `Relevés quotidiens des offres tech ouvertes depuis le ${since} : ${p(k, days)} de recrutement par entreprise, fonction, technologie et lieu.`,
      intro: "Un relevé de toutes les offres ouvertes est pris chaque jour à la fin de la journée UTC. Chaque jour garde sa propre page : les chiffres passés ne changent jamais.",
      date: "Date",
      open: "Ouvertes",
      change: "Évolution",
      new: "Nouvelles",
      closed: "Fermées",
      remote: "Télétravail",
    },
    day: {
      title: (date: string) => `Recrutement le ${date}`,
      description: (k: number, date: string) => `${p(k, openJobs)} le ${date}, par entreprise, fonction, technologie et lieu, avec ce qui a changé ce jour-là.`,
      asOf: (date: string) => `Offres ouvertes à la fin du ${date} (UTC).`,
      vsDayBefore: "par rapport à la veille",
      vsWeekBefore: "par rapport à la semaine précédente",
      newClosed: "Nouvelles / fermées",
      earlier: "← Jour précédent",
      later: "Jour suivant →",
    },
  },
  share: {
    label: "Partager",
    native: "Partager",
    linkedin: "LinkedIn",
    x: "X",
    facebook: "Facebook",
    copy: "Copier le lien",
    copied: "Copié",
    onLinkedin: "Partager sur LinkedIn",
    onX: "Partager sur X",
    onFacebook: "Partager sur Facebook",
    job: (title: string, employer: string, where: string) => `${title} chez ${employer}${where ? `, ${where}` : ""}`,
  },
  // Questions and answers on hub pages, also sent as FAQPage markup (src/lib/faq.ts).
  // Lists come ready-made: "Berlin (120)".
  faq: {
    heading: "Questions et réponses",
    tech: {
      count: {
        q: (tech: string) => `Combien d’offres ${tech} sont ouvertes en ce moment ?`,
        a: (k: number, tech: string, co: number, comp: number, date?: string) =>
          `${asOf(date)}Workog recense ${p(k, techJobs(tech))} dans ${p(co, countries)}, chez ${p(comp, companies)}. La liste est vérifiée chaque matin.`,
      },
      companies: { q: (tech: string) => `Quelles entreprises recrutent sur ${tech} ?`, a: (tech: string, top: string[]) => `Entreprises qui ont le plus d’offres ${tech} ouvertes : ${list(top)}.` },
      places: { q: (tech: string) => `Où se trouvent la plupart des offres ${tech} ?`, a: (tech: string, top: string[]) => `Lieux qui comptent le plus d’offres ${tech} ouvertes : ${list(top)}.` },
      remote: { q: (tech: string) => `Y a-t-il des offres ${tech} en télétravail ?`, a: (k: number, total: number, tech: string) => `Oui. Le télétravail est possible pour ${n(k)} des ${n(total)} offres ${tech} ouvertes.` },
    },
    company: {
      count: {
        q: (name: string) => `Combien d’offres sont ouvertes chez ${name} ?`,
        a: (k: number, name: string, date?: string) => `${asOf(date)}Workog recense ${p(k, openJobs)} chez ${name}. La liste est vérifiée chaque matin.`,
      },
      places: { q: (name: string) => `Où recrute ${name} ?`, a: (name: string, top: string[]) => `Villes qui comptent le plus d’offres ouvertes chez ${name} : ${list(top)}.` },
      technologies: { q: (name: string) => `Quelles technologies sont demandées chez ${name} ?`, a: (name: string, top: string[]) => `Technologies les plus citées dans les offres ouvertes chez ${name} : ${list(top)}.` },
      remote: { q: (name: string) => `Y a-t-il des offres en télétravail chez ${name} ?`, a: (k: number, total: number, name: string) => `Oui. Le télétravail est possible pour ${n(k)} des ${n(total)} offres ouvertes chez ${name}.` },
      apply: {
        q: (name: string) => `Comment postuler chez ${name} ?`,
        a: () => "Ouvrez l’offre sur Workog et suivez le lien vers l’annonce d’origine. La candidature se fait là-bas ; Workog ne reçoit pas de candidatures.",
      },
    },
    country: {
      count: {
        q: (place: string) => `Combien d’offres tech sont ouvertes ${inPlace(place)} ?`,
        a: (k: number, place: string, date?: string) => `${asOf(date)}Workog recense ${p(k, openTechJobs)} ${inPlace(place)}. La liste est vérifiée chaque matin.`,
      },
      cities: { q: (place: string) => `Quelles villes comptent le plus d’offres tech ${inPlace(place)} ?`, a: (place: string, top: string[]) => `Villes qui comptent le plus d’offres tech ouvertes ${inPlace(place)} : ${list(top)}.` },
      companies: { q: (place: string) => `Quelles entreprises recrutent ${inPlace(place)} ?`, a: (place: string, top: string[]) => `Entreprises qui ont le plus d’offres ouvertes ${inPlace(place)} : ${list(top)}.` },
      technologies: { q: (place: string) => `Quelles technologies sont les plus demandées ${inPlace(place)} ?`, a: (place: string, top: string[]) => `Technologies les plus citées dans les offres ouvertes ${inPlace(place)} : ${list(top)}.` },
      remote: { q: (place: string) => `Y a-t-il des offres tech en télétravail ${inPlace(place)} ?`, a: (k: number, total: number, place: string) => `Oui. Le télétravail est possible pour ${n(k)} des ${n(total)} offres tech ouvertes ${inPlace(place)}.` },
    },
    specialty: {
      count: {
        q: (s: string) => `Combien de postes en ${lower(s)} sont ouverts pour les médecins ?`,
        a: (k: number, s: string, date?: string) =>
          `${asOf(date)}Workog recense ${p(k, openPositions)} en ${lower(s)} pour médecins ${inEurope}. La liste est vérifiée chaque matin.`,
      },
      places: { q: (s: string) => `Où se trouvent la plupart des postes en ${lower(s)} ?`, a: (s: string, top: string[]) => `Lieux qui comptent le plus de postes ouverts en ${lower(s)} : ${list(top)}.` },
      levels: { q: (s: string) => `Quels niveaux de carrière sont recherchés en ${lower(s)} ?`, a: (s: string, top: string[]) => `Postes ouverts en ${lower(s)} par niveau de carrière : ${list(top)}.` },
    },
    hospital: {
      count: {
        q: (h: string) => `Combien d’offres pour médecins sont ouvertes chez ${h} ?`,
        a: (k: number, h: string, date?: string) => `${asOf(date)}Workog recense ${p(k, openJobs)} pour médecins chez ${h}. La liste est vérifiée chaque matin.`,
      },
      specialties: { q: (h: string) => `Dans quelles spécialités ${h} recrute ?`, a: (h: string, top: string[]) => `Offres ouvertes pour médecins chez ${h} par spécialité : ${list(top)}.` },
      levels: { q: (h: string) => `Quels niveaux de carrière recherche ${h} ?`, a: (h: string, top: string[]) => `Offres ouvertes pour médecins chez ${h} par niveau de carrière : ${list(top)}.` },
      apply: {
        q: (h: string) => `Comment postuler chez ${h} ?`,
        a: () => "Ouvrez l’offre sur Workog et suivez le lien vers l’annonce d’origine. La candidature se fait là-bas ; Workog ne reçoit pas de candidatures.",
      },
    },
  },
  insights: {
    heading: "Aperçu du marché",
    record: [
      (name: string, high: boolean, d: number) =>
        `${name} : ${high ? "plus" : "moins"} d’offres ouvertes aujourd’hui que n’importe quel autre jour des ${p(d, days)} suivis par Workog.`,
      (name: string, high: boolean, d: number) =>
        `Nouveau ${high ? "record" : "plus bas"} pour ${name} : aucun jour sur les ${p(d, days)} écoulés n’a compté ${high ? "plus" : "moins"} d’offres ouvertes.`,
    ],
    streak: [
      (name: string, up: boolean, d: number) => `${name} : le nombre d’offres ouvertes ${up ? "augmente" : "diminue"} depuis ${p(d, days)} d’affilée.`,
    ],
    rank: [
      (name: string, rank: number, of: number, peers: "companies" | "countries" | "specialties" | "states") =>
        `${name} : n° ${rank} sur ${p(of, insightPeers[peers])} en nombre d’offres ouvertes.`,
    ],
    share: [
      (name: string, pct: number, section: "tech" | "medicine") =>
        `${name} : ${n(pct)} % de toutes les ${section === "tech" ? "offres tech ouvertes" : "offres ouvertes pour médecins"} sur Workog.`,
    ],
    outpaced: [
      (name: string, pct: number, total: number, d: number, section: "tech" | "medicine") =>
        `${name} : ${signed(pct)} % en ${p(d, days)}, ${pct > total ? "mieux que" : "moins bien que"} ${section === "tech" ? "l’ensemble du marché tech" : "l’ensemble des offres pour médecins"} (${signed(total)} %).`,
    ],
    top: [(label: string, k: number, pct: number) => `La plus grande part : ${label}, avec ${p(k, openJobs)} (${n(pct)} %).`],
  },
} satisfies Messages;
