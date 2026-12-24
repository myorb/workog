import type { InfoMessages } from "./en.ts";

/**
 * The text of the pages under /info, one catalog per language like ../en.ts.
 *
 * Strings marked "HTML" are put on the page as markup: they may hold <strong>, <code> and <a>,
 * and the page escapes every value it passes in. All other strings are plain text.
 * Numbers and dates arrive already formatted for the language.
 */

export const fr = {
  // shared by every info page
  common: {
    copy: "Copier",
    copied: "Copié",
    selectAndCopy: "Sélectionnez et copiez",
    onThisPage: "Sur cette page",
    // footer links (src/layouts/Base.astro)
    footer: { ai: "Utiliser avec l’IA", privacy: "Confidentialité", terms: "Conditions", cookies: "Cookies" },
  },

  // the cards on /info and each article's title, description and byline tag (src/lib/articles.ts)
  articles: {
    market: {
      title: "Le marché de l’emploi par pays : ce que montre un mois de données Workog",
      summary: "Où se trouvent les offres tech et les offres pour médecins ouvertes, quels pays, technologies et spécialités ont progressé de novembre à décembre 2026, et quelle part de cette hausse vient des sites d’emploi.",
      tag: "Statistiques",
    },
    openSource: {
      title: "Workog est open source",
      summary: "Chaque collecteur, chaque comptage et chaque page de Workog se trouve sur GitHub sous licence MIT, avec les données d’offres quotidiennes. Voici ce que contient le dépôt et comment le faire tourner.",
      tag: "Open source",
    },
    ai: {
      title: "Connectez votre assistant IA à Workog",
      summary: "Ajoutez le serveur MCP de Workog à Claude, ChatGPT, Cursor ou toute autre application MCP, puis demandez-lui des offres avec vos mots. Gratuit, sans compte, sans clé.",
      tag: "IA et MCP",
    },
  },

  index: {
    title: "Infos",
    description: "Guides et actualités de Workog : comment chercher des offres avec votre assistant IA, d’où viennent les données et quelles sont les nouveautés.",
    lede: "Guides et actualités de Workog.",
    readMore: "Lire la suite →",
  },

  ai: {
    title: "Utiliser Workog avec l’IA",
    description: (techJobs: string, medicalJobs: string) =>
      `Connectez Claude, ChatGPT, Cursor ou toute autre application MCP à Workog et demandez-lui des offres : ${techJobs} offres tech et ${medicalJobs} offres pour médecins, actualisées chaque jour. Gratuit, sans compte.`,
    // HTML. `asOf` is the time of the last daily run, when there is one
    lede: (v: { techJobs: string; companies: string; medicalJobs: string; asOf?: string; mcpDocs: string }) =>
      `Demandez des offres à votre assistant IA et il cherche pour vous sur Workog : ${v.techJobs} offres tech ouvertes dans ${v.companies} entreprises et ${v.medicalJobs} offres ouvertes pour médecins dans toute l’Europe${v.asOf ? `, au ${v.asOf}` : ""}. Tout passe par le <a href="${v.mcpDocs}">serveur MCP</a> de Workog, auquel peut se connecter toute application compatible avec le Model Context Protocol. C’est gratuit, sans compte et sans clé.`,
    serverUrl: "URL du serveur",
    jump: { connect: "Connexion", ask: "Que demander", tools: "Outils", how: "Fonctionnement", noMcp: "Sans MCP" },
    connect: {
      heading: "Connectez votre application",
      // menu names are the apps' own; keep them as the app shows them
      claude: {
        name: "Claude (web, ordinateur, mobile)",
        steps: [
          "Ouvrez Settings → Connectors et choisissez Add custom connector.",
          "Nommez-le Workog et collez l’URL du serveur ci-dessous. Laissez les champs OAuth vides.",
          "Dans une conversation, activez Workog depuis le menu des outils et demandez des offres.",
        ],
      },
      claudeCode: {
        name: "Claude Code",
        steps: ["Installez le plugin. Il apporte le serveur et une compétence find-jobs, et s’exécute sur votre machine."],
        alt: "Ou ajoutez uniquement le serveur, par son URL :",
      },
      chatgpt: {
        name: "ChatGPT",
        steps: [
          "Activez le mode développeur dans Settings → Apps & Connectors → Advanced settings.",
          "Créez un connecteur avec l’URL du serveur ci-dessous, sans authentification.",
          "Dans une nouvelle conversation, choisissez Workog parmi les outils.",
        ],
      },
      cursor: {
        name: "Cursor, VS Code, Windsurf et autres applications MCP",
        steps: ["Ajoutez Workog à la configuration MCP de l’application (pour Cursor, ~/.cursor/mcp.json). Les applications qui ne lancent que des serveurs locaux peuvent l’exécuter depuis le dépôt avec Node 20 ou une version plus récente."],
        alt: "Serveur local à la place de l’URL (après avoir cloné github.com/myorb/workog) :",
      },
      note: "Les noms des menus changent d’une version à l’autre des applications ; si l’un d’eux a été déplacé, cherchez « connecteurs » (connectors), « serveurs MCP » (MCP servers) ou « outils » (tools) dans les paramètres de l’application.",
    },
    ask: {
      heading: "Que demander",
      text: "Parlez-lui comme vous le feriez avec un recruteur : le poste, le niveau, le lieu (ou le télétravail) et ce qui compte le plus pour vous. L’assistant choisit les filtres, lit les annonces prometteuses et revient avec une courte sélection et les liens pour postuler.",
      // example requests, three for tech and three for medicine
      tech: [
        "Trouve des postes senior TypeScript ou Node.js à Berlin ou en télétravail en Allemagne, publiés cette semaine. Lis les cinq meilleurs et dis-moi lesquels conviennent à un principal engineer.",
        "Quelles entreprises recrutent le plus d’ingénieurs Rust en Europe en ce moment ?",
        "Compare les offres d’ingénierie en télétravail chez Stripe, Cloudflare et Datadog : combien sont ouvertes, et quels pays acceptent-elles ?",
      ],
      medicine: [
        "Oberarzt Kardiologie in Bayern : quelles offres sont ouvertes, et quels hôpitaux recrutent ?",
        "Offres d’anesthésiste senior (consultant) au Royaume-Uni avec un salaire indiqué. Trie par rémunération et donne-moi les liens pour postuler.",
        "Où en Europe y a-t-il le plus d’offres pour internes en psychiatrie, et comment cela a-t-il évolué depuis un mois ?",
      ],
    },
    tools: {
      heading: "Les outils dont dispose l’assistant",
      tool: "Outil",
      does: "Ce qu’il fait",
      search_jobs: "Trouve les offres ouvertes par mots de l’intitulé, entreprise, employeur, pays, ville, télétravail, technologie, fonction, type de contrat, spécialité médicale, niveau de carrière, Land allemand et date à laquelle Workog les a vues pour la première fois. Un filtre accepte plusieurs valeurs (berlin, munich). La recherche textuelle comprend « ou », les variantes d’orthographe (frontend, front-end) et les noms dans d’autres langues (Kardiologe) ; quand aucune offre ne correspond à tout, les plus proches sont renvoyées. Renvoie jusqu’à 50 offres par appel, chacune avec son lien Workog.",
      get_job: "Lit une annonce en entier : description, employeur, type de contrat, salaire s’il est indiqué, dates et lien pour postuler sur le site de l’employeur ou du site d’emploi. Signale si l’offre est fermée.",
      count_jobs: "Compte les offres correspondantes, réparties par entreprise, ville, pays, technologie, spécialité, niveau, etc. Indique aussi les valeurs qu’accepte un filtre.",
      market_summary: "Les chiffres clés du jour avec leur évolution sur 30 jours, chacun lié à sa page Workog pour pouvoir le citer.",
      note: "Les quatre outils ne font que lire. Le serveur ne peut ni postuler à des offres, ni vous inscrire à quoi que ce soit, ni contacter des employeurs.",
    },
    how: {
      heading: "Fonctionnement",
      // HTML, one list item each
      items: (v: { repo: string }) => [
        `<strong>Les mêmes données que le site.</strong> Workog récupère les offres une fois par jour sur les sites carrières des entreprises, les sites d’emploi tech, les services publics de l’emploi (Bundesagentur für Arbeit, NHS Jobs, Arbetsförmedlingen, job-room.ch, EURES) et auprès des groupes hospitaliers. Le serveur cherche parmi les offres ouvertes lors de cette collecte ; une offre peut donc avoir été fermée depuis, et <code>get_job</code> le signale.`,
        `<strong>Vous postulez sur le site de l’employeur.</strong> Workog ne reçoit pas de candidatures. Chaque annonce renvoie à l’offre d’origine, et c’est là que vous postulez.`,
        `<strong>Des chiffres que vous pouvez citer.</strong> Les comptages portent sur les offres ouvertes lors de la dernière collecte quotidienne de Workog, et <code>market_summary</code> donne chaque chiffre avec sa date et sa page.`,
        `<strong>Posez vos questions dans n’importe quelle langue, les annonces restent telles que publiées.</strong> Écrivez dans votre langue. Les annonces médicales sont souvent en allemand, en français ou en suédois, et l’assistant peut vous les résumer.`,
        `<strong>Respect de la vie privée dès la conception.</strong> Ni connexion ni clé. Le serveur lit les fichiers d’offres publics de Workog et n’enregistre pas vos recherches. Les règles de confidentialité de votre application d’assistant continuent de s’appliquer à votre conversation.`,
        `<strong>Open source.</strong> Le serveur se trouve dans <a href="${v.repo}">plugins/workog</a> sur GitHub.`,
      ],
    },
    noMcp: {
      heading: "Sans MCP",
      text: "Pour les assistants qui naviguent sur le web, ou pour vos propres scripts :",
      llms: "un plan du site en Markdown pour les modèles de langage.",
      llmsFull: "les chiffres clés du jour en texte brut.",
      api: "toutes les offres ouvertes en JSON, une ligne allégée par offre (intitulé, employeur, lieux, étiquettes, dates), mises à jour à chaque collecte quotidienne.",
    },
  },

  openSource: {
    // HTML
    lede: (v: { jobs: string; repo: string; license: string }) =>
      `Tout ce qui fait tourner Workog est public : le code qui récupère ${v.jobs} offres ouvertes chaque matin, les règles qui décident qu’une offre est fermée, le site, les rapports et le serveur MCP. Les données aussi, enregistrées dans le dépôt après chaque collecte quotidienne. Tout se trouve sur <a href="${v.repo}">github.com/myorb/workog</a> sous <a href="${v.license}">licence MIT</a>.`,
    openOnGithub: "Ouvrir sur GitHub",
    why: {
      heading: "Pourquoi c’est ouvert",
      text: [
        "Un site d’offres d’emploi avance des affirmations : cette offre est toujours ouverte, cette entreprise a 400 postes à pourvoir, les offres en cardiologie ont augmenté de 15 % ce mois-ci. Le code et les données étant publics, chacun peut vérifier comment chacun de ces chiffres est calculé, retrouver le jour où une offre est apparue pour la première fois ou voir pourquoi une source est revenue à ses données de la veille. Si un comptage semble faux, l’explication se trouve dans le dépôt.",
        "Cela permet aussi de s’appuyer facilement sur Workog. L’index des offres, les relevés quotidiens et le serveur MCP sont là pour être réutilisés, et ajouter une entreprise ne demande qu’une ligne.",
      ],
    },
    parts: {
      heading: "Ce que contient le dépôt",
      path: "Chemin",
      what: "Ce que c’est",
      fetchers: "Un module par source. Les plateformes de recrutement (Greenhouse, Ashby, Lever, SmartRecruiters, Workday, Eightfold), les sites des grandes entreprises (Amazon, Apple, Google), les sites d’emploi (Arbeitnow, We Work Remotely, Working Nomads), les services publics de l’emploi (Bundesagentur für Arbeit, NHS Jobs, EURES, Arbetsförmedlingen, job-room.ch) et les groupes hospitaliers.",
      fetch: "Le pipeline quotidien : récupérer, normaliser, valider, fusionner avec la veille, écrire.",
      data: "Les données elles-mêmes, enregistrées chaque jour : les offres ouvertes par source, les offres fermées dans une archive permanente et un relevé des comptages à la fin de chaque journée.",
      src: "Le site Astro : une page pré-générée par offre et les pages de navigation, en anglais, ukrainien, espagnol, allemand et français.",
      jobIndex: "L’index des offres ouvertes sous /api/v1 : chaque offre ouverte sous forme d’une ligne JSON allégée.",
      plugin: "Le serveur MCP et le plugin Claude Code qui permettent à un assistant IA de chercher sur Workog.",
      // HTML
      note: (v: { companies: string; file: string }) =>
        `La rubrique tech lit directement les sites carrières de ${v.companies} entreprises et les sites d’emploi. Chaque source est configurée dans <a href="${v.file}"><code>data/companies.json</code></a>.`,
    },
    day: {
      heading: "Le déroulement d’une journée",
      steps: [
        { time: "05:00 UTC", text: "Un workflow GitHub Actions démarre et interroge toutes les sources, douze à la fois, les plus grosses d’abord." },
        { time: "Contrôles", text: "Une source qui échoue, ne renvoie rien, tombe sous la moitié des offres de la veille ou dont plus d’un cinquième des offres échouent à la validation conserve le fichier de la veille, et une alerte est envoyée." },
        { time: "Fusion", text: "Les nouvelles offres sont ajoutées. Une offre n’est fermée qu’après avoir été absente de deux collectes réussies d’affilée : un site d’emploi qui omet des offres au hasard ne les ferme donc pas par erreur." },
        { time: "Commit", text: "Les fichiers modifiés dans data/ sont enregistrés sur main. Si rien n’a changé, l’exécution s’arrête là." },
        { time: "Déploiement", text: "DigitalOcean App Platform lance les tests, génère le site statique et le déploie. Si un test échoue, la version précédente reste en ligne." },
        { time: "Ping", text: "Une fois la nouvelle version en ligne, les URL des offres modifiées sont transmises à IndexNow et à l’Indexing API de Google." },
      ],
      after: "Une offre fermée garde sa page pendant 14 jours, avec la mention « fermée », puis rejoint l’archive, où elle reste. Si elle rouvre, elle retrouve son ancienne page et sa date de première apparition. Les relevés quotidiens ne sont jamais supprimés : le rapport d’un mois terminé affiche donc toujours les mêmes chiffres.",
    },
    run: {
      heading: "Faites-le tourner vous-même",
      // HTML
      text: (v: { bun: string }) =>
        `Il vous faut <a href="${v.bun}">Bun</a>. La pile technique repose sur TypeScript, Astro et zod, avec GitHub Actions pour la collecte quotidienne et DigitalOcean App Platform pour l’hébergement.`,
      // the comments after each shell command
      comments: {
        fetch: "récupérer quelques entreprises (ou toutes, sans noms)",
        build: "pré-générer le site dans dist/",
        preview: "le servir sur localhost:4321",
        test: "tests unitaires du pipeline",
      },
      // HTML
      readme: (v: { readme: string }) =>
        `Le <a href="${v.readme}">README</a> explique le reste : le workflow quotidien, l’organisation des fichiers, la manière dont les grandes entreprises sont récupérées et celle dont le serveur MCP est construit.`,
    },
    contribute: {
      heading: "Contribuer",
      // HTML, each followed on the page by nothing but the first, which is followed by a code sample
      company: `<strong>Ajouter une entreprise.</strong> Si elle recrute via Greenhouse, Ashby, Lever, SmartRecruiters, Workday ou Eightfold, il suffit d’une entrée dans <code>data/companies.json</code> :`,
      source: `<strong>Ajouter une source.</strong> Une nouvelle plateforme de recrutement, un nouveau site d’emploi ou un nouveau service public de l’emploi, c’est un module dans <code>scripts/fetchers/</code> qui renvoie des offres dans le schéma commun.`,
      language: (v: { messages: string }) =>
        `<strong>Améliorer une langue.</strong> Le texte de l’interface de chaque langue tient dans un seul fichier de <a href="${v.messages}"><code>src/lib/messages/</code></a>.`,
      problem: (v: { issues: string }) =>
        `<strong>Signaler un problème.</strong> Un comptage erroné, une offre qui ne se ferme pas, un employeur manquant : <a href="${v.issues}">ouvrez un ticket</a>.`,
    },
    // HTML
    next: (v: { ai: string }) => `Vous voulez chercher sur Workog depuis Claude, ChatGPT ou Cursor ? Lisez <a href="${v.ai}">Connectez votre assistant IA à Workog</a>.`,
  },

  // /info/job-market-by-country. Percent changes arrive signed and with their sign: "+12%", "−3%"
  market: {
    figures: (from: string, to: string) => `chiffres du ${from} au ${to}`,
    lede: (v: { end: string; base: string; techChange: string; techOpen: string; medChange: string; medOpen: string }) =>
      `Workog compte chaque offre ouverte qu’il recense à la fin de chaque journée. Entre le ${v.base} et le ${v.end}, le nombre d’offres tech ouvertes a augmenté (${v.techChange}) pour atteindre ${v.techOpen}, et celui des offres ouvertes pour médecins a augmenté (${v.medChange}) pour atteindre ${v.medOpen}. L’essentiel de la hausse côté tech vient des sites d’emploi que lit Workog plutôt que des sites carrières des entreprises, et c’est en Europe qu’elle a été la plus forte.`,
    kpis: {
      techJobs: "offres tech ouvertes",
      inUs: "d’entre elles aux États-Unis",
      usJobs: (change: string) => `offres aux États-Unis : ${change}`,
      europe: "offres tech en Europe",
      doctors: "offres ouvertes pour médecins",
      inDays: (change: string, days: number) => `${change} en ${days} ${days > 1 ? "jours" : "jour"}`,
    },
    countries: {
      heading: "Les offres tech par pays",
      text: (v: { usShare: number; europeFrom: number; europeTo: number }) =>
        `Les États-Unis concentrent ${v.usShare} % des offres tech recensées par Workog, car la plupart des entreprises qu’il suit sont américaines et y publient la majorité de leurs postes. La part de l’Europe est passée de ${v.europeFrom} % à ${v.europeTo} %.`,
      note: (end: string, base: string) => `Offres tech ouvertes le ${end} et évolution depuis le ${base}. Une offre publiée dans plusieurs pays compte une fois dans chacun.`,
      // shown in place of a change for a row with no earlier count
      new: "nouveau",
      grew: "Plus fortes hausses",
      grewNote: "Pays comptant au moins 200 offres au départ",
      shrank: "Plus fortes baisses",
      shrankNote: "Même seuil",
    },
    boards: {
      heading: "Sites d’emploi et sites carrières",
      // HTML. `boards` is a list of linked board names, each with its change
      text: (v: { growth: string; boardGrowth: string; boardShare: number; boards: string; directChange: string; directFrom: string; directTo: string }) =>
        `Workog lit deux types de sources : les sites carrières des entreprises et les sites d’emploi qui regroupent de nombreux employeurs. Sur les ${v.growth} offres tech supplémentaires, ${v.boardGrowth} (${v.boardShare} %) viennent des sites d’emploi : ${v.boards}. Les offres des sites carrières des entreprises ont progressé (${v.directChange}), passant de ${v.directFrom} à ${v.directTo}.`,
      remote: (v: { from: string; to: string; change: string; share: number }) =>
        `Arbeitnow publie surtout des offres en Allemagne et We Work Remotely uniquement des offres en télétravail, ce qui explique en grande partie pourquoi l’Allemagne et le télétravail ont progressé plus vite que le reste. Les offres en télétravail sont passées de ${v.from} à ${v.to} (${v.change}), soit ${v.share} % de toutes les offres tech ouvertes. Une partie de la croissance d’un site d’emploi tient au fait qu’il couvre une plus grande part du marché, non au fait que les employeurs recrutent davantage.`,
      adding: "Entreprises qui ajoutent le plus d’offres",
      cutting: "Entreprises qui en retirent le plus",
    },
    technologies: {
      heading: "Technologies",
      // HTML. `fastest` is a list of linked technology names, each with its change
      text: (v: { first: string; firstCount: string; second: string; third: string; fastest: string }) =>
        `${v.first} est la technologie citée dans le plus grand nombre d’annonces (${v.firstCount}), devant ${v.second} et ${v.third}. Parmi les technologies citées dans au moins 500 annonces, les plus fortes progressions : ${v.fastest}.`,
    },
    doctors: {
      heading: "Les offres pour médecins par pays",
      text: (v: { first: string; firstCount: string; second: string; secondCount: string }) =>
        `La rubrique médecine s’appuie sur les services publics de l’emploi et les groupes hospitaliers d’Europe ; sa carte n’a donc rien à voir avec celle de la tech. En tête : ${v.first}, avec ${v.firstCount} offres ouvertes, puis ${v.second}, avec ${v.secondCount}.`,
      note: (end: string, base: string) => `Offres ouvertes pour médecins le ${end} et évolution depuis le ${base}.`,
      // HTML. `top` is a specialty name; `fastest` is a list of linked specialty names, each with its change
      specialties: (v: { top: string; topCount: string; fastest: string }) =>
        `La spécialité qui compte le plus d’offres : ${v.top} (${v.topCount}). Parmi les spécialités comptant au moins 300 offres, les plus fortes progressions : ${v.fastest}.`,
    },
    how: {
      heading: "Comment lire ces chiffres",
      // HTML, one list item each
      items: (v: { sources: string; boards: number; start: string; openSource: string }) => [
        `<strong>Des offres ouvertes, pas des embauches.</strong> Un comptage indique combien d’annonces étaient ouvertes à la fin d’une journée. Une entreprise peut pourvoir un poste et laisser l’annonce en ligne, ou recruter sans rien publier.`,
        `<strong>Uniquement les sources que lit Workog.</strong> ${v.sources} sources tech, pour la plupart de grandes entreprises américaines, plus ${v.boards} sites d’emploi, et les services publics de l’emploi européens pour les médecins. Les pays où ces sources publient peu paraissent plus petits que leur marché réel.`,
        `<strong>Comparer ce qui est comparable.</strong> Les évolutions ne sont jamais calculées de part et d’autre d’un jour où Workog a ajouté ou perdu des sources ; c’est pourquoi cet article commence le ${v.start}.`,
        `<strong>Vérifiez par vous-même.</strong> Les relevés quotidiens derrière chaque chiffre se trouvent dans le <a href="${v.openSource}">dépôt open source</a>, sous <code>data/history</code>.`,
      ],
    },
    more: {
      heading: "Suivre les chiffres",
      // HTML, one list item each
      items: (v: { analytics: string; techReport: string; medReport: string; locations: string; medLocations: string; ai: string }) => [
        `<a href="${v.analytics}">Statistiques tech</a> : tendances quotidiennes par entreprise, technologie et pays`,
        `<a href="${v.techReport}">Rapport sur l’emploi tech</a> et <a href="${v.medReport}">rapport sur le marché de l’emploi médical</a> de ce mois, actualisés chaque jour`,
        `<a href="${v.locations}">Offres tech par lieu</a> et <a href="${v.medLocations}">offres pour médecins par lieu</a>`,
        `Ou demandez à votre assistant, après l’avoir <a href="${v.ai}">connecté à Workog</a> : « Comment le nombre d’offres tech en Allemagne a-t-il évolué ce mois-ci ? »`,
      ],
    },
  },

  privacy: {
    title: "Politique de confidentialité",
    description: "Ce que collectent le site web et le serveur MCP de Workog, pourquoi, qui d’autre le reçoit, combien de temps c’est conservé et ce que vous pouvez faire.",
    // HTML
    lede: `Workog recense des offres d’emploi ouvertes. Vous n’avez pas besoin de compte pour l’utiliser, et il ne vous demande jamais votre nom, votre adresse e-mail, votre CV ni aucune autre information personnelle. Cette politique couvre le site web workog.com et le serveur MCP de Workog à l’adresse <code>https://workog.com/mcp</code>, que des assistants IA comme ChatGPT et Claude utilisent pour chercher sur Workog.`,
    short: {
      heading: "En bref",
      // HTML, one list item each
      items: [
        `<strong>Le serveur MCP ne conserve pas vos recherches.</strong> Il répond à chaque requête et l’oublie. Il ne dépose aucun cookie et n’a pas de comptes.`,
        `<strong>Le site web n’utilise Google Analytics que si vous l’acceptez</strong> dans le bandeau de cookies. Google Analytics compte les visites et montre quelles pages sont utilisées.`,
        `<strong>Workog ne vend pas de données</strong> et ne les utilise pas pour établir des profils publicitaires.`,
        `<strong>Vous postulez sur le site de l’employeur</strong>, pas sur Workog ; Workog ne reçoit donc jamais de candidature.`,
      ],
    },
    mcp: {
      heading: "Le serveur MCP (ChatGPT, Claude et autres assistants IA)",
      text: "Lorsque vous demandez des offres à votre assistant, celui-ci envoie à Workog une requête d’outil : par exemple une recherche de « senior backend engineer » à Berlin, ou l’identifiant d’une offre à lire. Workog n’utilise cette requête que pour trouver les offres correspondantes et les renvoyer.",
      // HTML, one list item each
      items: [
        `<strong>Ce que Workog reçoit :</strong> les termes de recherche et les filtres que l’assistant choisit d’envoyer (poste, lieu, technologie, spécialité, entreprise, etc.), ainsi que les informations techniques que comporte toute requête web, comme une adresse IP et l’heure. Workog ne reçoit ni votre conversation, ni votre nom, ni votre compte auprès de l’assistant.`,
        `<strong>Ce que Workog conserve :</strong> rien de la recherche. Les requêtes sont traitées en mémoire et ne sont écrites ni dans une base de données ni dans un journal des recherches. Si une requête échoue, un message d’erreur technique est journalisé afin que la panne puisse être corrigée.`,
        `<strong>Ni connexion, ni cookies, ni suivi.</strong> Le serveur ne vous identifie pas, ne relie pas vos requêtes entre elles et n’établit pas de profil.`,
      ],
      // HTML
      after: (v: { openai: string; anthropic: string }) =>
        `Votre application d’assistant traite votre conversation selon sa propre politique de confidentialité, par exemple <a href="${v.openai}">celle d’OpenAI</a> ou <a href="${v.anthropic}">celle d’Anthropic</a>. Veuillez ne pas saisir d’informations personnelles, comme des données de santé ou des numéros d’identification, dans une recherche d’emploi : Workog n’en a pas besoin.`,
    },
    website: {
      heading: "Le site web",
      // HTML, one list item each
      items: (v: { google: string; cookies: string }) => [
        `<strong>Google Analytics, uniquement avec votre consentement.</strong> Le bandeau de cookies pose la question avant que quoi que ce soit ne soit chargé. Si vous acceptez, Google Analytics dépose des cookies et envoie à Google les pages que vous consultez, votre navigateur et votre type d’appareil, la page d’où vous venez, votre localisation approximative et, puisqu’elle en découle, votre adresse IP. Workog s’en sert pour voir quelles pages sont utilisées et d’où viennent les visites. Google traite ces données conformément à la <a href="${v.google}">politique de confidentialité de Google</a>.`,
        `<strong>Votre choix.</strong> Votre navigateur enregistre votre réponse sous le nom <code>analytics-consent</code> dans le stockage local, afin que le bandeau ne réapparaisse pas. Elle ne quitte jamais votre appareil. Si vous refusez, Google Analytics n’est pas chargé du tout.`,
        `<strong>Réglages.</strong> Un cookie <code>list-sort</code> retient si vous triez les listes par nombre d’offres ou de A à Z. Il ne contient que ce choix. Tous les cookies et réglages enregistrés sont listés sur la page <a href="${v.cookies}">Consentement aux cookies</a>.`,
        `<strong>Liens sortants.</strong> Les pages d’offres renvoient à l’annonce d’origine sur le site de l’employeur ou du site d’emploi, et certaines pages affichent une publicité pour cvsha.com ou taskek.com, signalée comme telle. Rien n’est envoyé à ces sites tant que vous ne cliquez pas ; si vous cliquez, leurs propres politiques de confidentialité s’appliquent. Le lien publicitaire porte des paramètres de campagne qui indiquent de quel emplacement de Workog vous venez, pas qui vous êtes.`,
      ],
    },
    postings: {
      heading: "Les offres d’emploi",
      // HTML
      text: (v: { email: string; issues: string }) =>
        `Workog republie des offres d’emploi que des employeurs et des services publics de l’emploi ont publiées, avec un lien vers l’original. Une annonce peut nommer un recruteur ou une personne à contacter parce que l’employeur l’y a fait figurer. Si vous êtes nommé dans une annonce et souhaitez qu’elle soit retirée de Workog, écrivez à <a href="mailto:${v.email}">${v.email}</a> ou <a href="${v.issues}">ouvrez un ticket</a> en indiquant le lien de l’offre, et elle sera retirée.`,
    },
    recipients: {
      heading: "Qui d’autre reçoit des données",
      who: "Qui",
      whatFor: "Pour quoi faire",
      digitalOcean: "Héberge le site web et le serveur MCP ; il traite donc chaque requête, adresses IP comprises, pour fournir et protéger le service.",
      google: "Google Analytics sur le site web, comme décrit ci-dessus.",
      after: "Workog ne vend ni ne loue de données personnelles, et ne les communique à d’autres que les entreprises ci-dessus que lorsque la loi l’exige.",
    },
    retention: {
      heading: "Combien de temps les données sont conservées",
      // HTML, one list item each
      items: [
        `<strong>Recherches MCP :</strong> non conservées. Chaque requête disparaît une fois qu’il y a été répondu.`,
        `<strong>Journaux d’erreurs et journaux de requêtes de l’hébergeur :</strong> conservés seulement pendant la durée de conservation des journaux de DigitalOcean, puis supprimés automatiquement.`,
        `<strong>Google Analytics :</strong> 14 mois au maximum, la durée la plus longue que permet Google Analytics ; les rapports ne montrent jamais que des totaux.`,
      ],
    },
    choices: {
      heading: "Vos choix",
      // HTML, one list item each. "Cookie settings" is the footer button's label (cookieSettings in ../en.ts)
      items: (v: { email: string; issues: string }) => [
        `Le serveur MCP fonctionne sans aucune donnée personnelle. Vous pouvez le déconnecter de votre assistant à tout moment dans les paramètres de cette application.`,
        `Google Analytics ne s’exécute que si vous l’acceptez. Vous pouvez modifier votre réponse à tout moment avec <strong>Paramètres des cookies</strong> en bas de chaque page ; le retrait de votre consentement l’empêche d’être chargé à nouveau. Workog fonctionne de la même façon sans lui.`,
        `Vous pouvez demander quelles données Workog détient à votre sujet, ou demander qu’elles soient corrigées ou supprimées, en écrivant à <a href="mailto:${v.email}">${v.email}</a> ou en <a href="${v.issues}">ouvrant un ticket</a>. Si vous êtes dans l’UE ou au Royaume-Uni, vous avez également le droit d’introduire une réclamation auprès de votre autorité de protection des données.`,
      ],
    },
    changes: {
      heading: "Modifications",
      // HTML
      text: (v: { history: string }) =>
        `Si cette politique change, la nouvelle version est publiée ici avec une nouvelle date. L’historique de chaque modification est public dans le <a href="${v.history}">dépôt</a>.`,
    },
    contact: {
      heading: "Contact",
      // HTML
      text: (v: { email: string; issues: string }) =>
        `Questions sur cette politique ou sur vos données : <a href="mailto:${v.email}">${v.email}</a> ou <a href="${v.issues}">github.com/myorb/workog/issues</a>.`,
    },
    // HTML
    next: (v: { terms: string; cookies: string; ai: string }) =>
      `Voir aussi les <a href="${v.terms}">conditions d’utilisation</a>, la page <a href="${v.cookies}">Consentement aux cookies</a> et <a href="${v.ai}">comment connecter votre assistant IA à Workog</a>.`,
  },

  terms: {
    title: "Conditions d’utilisation",
    description: "Les conditions d’utilisation du site web, des données d’offres, de l’API et du serveur MCP de Workog.",
    // HTML
    lede: `Ces conditions couvrent workog.com, son index des offres sous <code>/api/v1</code> et le serveur MCP de Workog à l’adresse <code>https://workog.com/mcp</code>. En utilisant l’un d’eux, vous acceptez ces conditions.`,
    what: {
      heading: "Ce qu’est Workog",
      text: "Workog est une liste gratuite, en lecture seule, d’offres d’emploi ouvertes, collectées une fois par jour sur les sites carrières des entreprises, les sites d’emploi et les services publics de l’emploi. Il ne reçoit pas de candidatures, ne vous inscrit à rien et ne contacte pas les employeurs. Vous postulez sur le site de l’employeur ou du site d’emploi, selon leurs conditions.",
    },
    information: {
      heading: "Les informations sur les offres",
      items: [
        "Les annonces sont le texte des employeurs eux-mêmes, affiché tel que publié. Workog ne les vérifie pas et ne peut pas garantir qu’elles sont exactes, complètes ou toujours ouvertes : une offre peut être fermée entre deux collectes quotidiennes.",
        "Les comptages et les rapports décrivent les offres que Workog a trouvées lors d’une collecte donnée, pas l’ensemble du marché de l’emploi.",
        "Rien sur Workog ne constitue un conseil professionnel, juridique ou financier. Vérifiez l’annonce d’origine avant de postuler.",
      ],
    },
    api: {
      heading: "Utilisation de l’API et du serveur MCP",
      // HTML, one list item each
      items: (v: { license: string }) => [
        `Utilisez-les à un rythme raisonnable. N’essayez pas de surcharger, de casser ou de contourner le service, et ne l’utilisez pas pour envoyer du spam ni à des fins illicites.`,
        `Le service peut changer, ralentir ou s’arrêter sans préavis, et l’accès peut être bloqué pour quiconque en abuse.`,
        `Le <a href="${v.license}">code et les données</a> sont ouverts sous licence MIT. Les offres d’emploi restent l’œuvre des employeurs qui les ont publiées.`,
      ],
    },
    warranty: {
      heading: "Absence de garantie",
      text: "Workog est fourni « en l’état », sans garantie d’aucune sorte. Dans la mesure permise par la loi, Workog n’est responsable d’aucune perte résultant de son utilisation ou de la confiance accordée à ses informations, y compris une offre qui se révèle fermée, modifiée ou différente de ce qu’elle paraissait.",
    },
    privacy: {
      heading: "Confidentialité",
      // HTML
      text: (v: { privacy: string }) => `La manière dont Workog traite les données est décrite dans la <a href="${v.privacy}">politique de confidentialité</a>.`,
    },
    changes: {
      heading: "Modifications et contact",
      // HTML
      text: (v: { email: string; issues: string }) =>
        `Les nouvelles versions de ces conditions sont publiées ici avec une nouvelle date. Questions ou problèmes : <a href="mailto:${v.email}">${v.email}</a> ou <a href="${v.issues}">github.com/myorb/workog/issues</a>.`,
    },
  },

  cookies: {
    // the page's title is cookieLink in ../en.ts ("Cookie consent")
    description: "Quels cookies et quel stockage du navigateur Workog utilise, à quoi sert chacun, combien de temps il dure et comment modifier votre choix.",
    lede: "Workog fonctionne sans cookies. Il enregistre quelques petits réglages dans votre navigateur pour que le site retienne vos choix, et il n’utilise les cookies de Google Analytics que si vous les autorisez dans le bandeau de cookies.",
    choice: {
      heading: "Votre choix",
      // HTML. "Accept", "Decline" and "Cookie settings" are the buttons' labels (cookieOk, cookieNo, cookieSettings in ../en.ts)
      accept: `<strong>Accepter</strong> charge Google Analytics, qui dépose les cookies listés sous « Mesure d’audience » ci-dessous.`,
      decline: `<strong>Refuser</strong> laisse Google Analytics désactivé. Rien n’est envoyé à Google et le site fonctionne de la même façon.`,
      // HTML. `open` is a button that opens the cookie settings, labelled with `openSettings`
      change: (v: { open: string }) =>
        `Vous pouvez modifier votre réponse à tout moment : ${v.open}, ou utilisez <strong>Paramètres des cookies</strong> en bas de chaque page.`,
      openSettings: "ouvrez les paramètres des cookies",
    },
    table: { name: "Nom", type: "Type", setBy: "Déposé par", whatFor: "À quoi il sert", lasts: "Durée" },
    necessary: {
      heading: "Nécessaires : toujours actifs",
      text: "Ils ne font que retenir les réglages que vous avez choisis. Ils ne quittent jamais votre appareil, sauf dans le cadre des requêtes normales vers workog.com, et ils ne vous identifient pas.",
      localStorage: "Stockage local",
      cookie: "Cookie",
      consent: "Votre réponse au bandeau de cookies, pour qu’il ne vous repose pas la question.",
      consentLasts: "Jusqu’à ce que vous l’effaciez",
      sort: "Si les listes sont triées par nombre d’offres (∑) ou de A à Z, pour que chaque page applique votre choix.",
      sortLasts: "1 an",
    },
    analytics: {
      heading: "Mesure d’audience : seulement si vous acceptez",
      // HTML
      text: (v: { privacy: string; cookies: string }) =>
        `Google Analytics compte les visites et montre quelles pages sont utilisées et d’où viennent les visiteurs. Workog ne regarde jamais que des totaux. Google traite les données conformément à la <a href="${v.privacy}">politique de confidentialité de Google</a> ; voir aussi <a href="${v.cookies}">comment Google utilise les cookies</a>.`,
      ga: "Distingue les visites provenant d’un même navigateur.",
      gaId: "Suit la visite en cours.",
      lasts: "2 ans",
      after: "Si vous refusez, ou si vous retirez votre consentement par la suite, Google Analytics n’est pas chargé et ne dépose pas ces cookies. Les cookies qu’il a déposés avant votre retrait restent dans votre navigateur jusqu’à leur expiration ou jusqu’à ce que vous les supprimiez dans les paramètres de votre navigateur.",
    },
    ads: {
      heading: "Pas de cookies publicitaires",
      text: "Workog n’utilise pas de cookies publicitaires ni de cookies de réseaux sociaux. Certaines pages affichent une publicité pour cvsha.com ou taskek.com, signalée comme telle ; c’est un simple lien, et rien n’est envoyé à ces sites tant que vous ne cliquez pas dessus.",
    },
    changes: {
      heading: "Modifications et contact",
      // HTML
      text: (v: { history: string; email: string; issues: string }) =>
        `Si les cookies qu’utilise Workog changent, cette page est mise à jour avec une nouvelle date ; chaque modification est publique dans le <a href="${v.history}">dépôt</a>. Questions : <a href="mailto:${v.email}">${v.email}</a> ou <a href="${v.issues}">github.com/myorb/workog/issues</a>.`,
    },
    // HTML
    next: (v: { privacy: string; terms: string }) =>
      `Voir aussi la <a href="${v.privacy}">politique de confidentialité</a> et les <a href="${v.terms}">conditions d’utilisation</a>.`,
  },
} satisfies InfoMessages;
