import type { InfoMessages } from "./en.ts";

/**
 * The text of the pages under /info, one catalog per language like ../en.ts.
 *
 * Strings marked "HTML" are put on the page as markup: they may hold <strong>, <code> and <a>,
 * and the page escapes every value it passes in. All other strings are plain text.
 * Numbers and dates arrive already formatted for the language.
 */

export const de = {
  // shared by every info page
  common: {
    copy: "Kopieren",
    copied: "Kopiert",
    selectAndCopy: "Markieren und kopieren",
    onThisPage: "Auf dieser Seite",
    // footer links (src/layouts/Base.astro)
    footer: { ai: "Mit KI nutzen", privacy: "Datenschutz", terms: "Nutzungsbedingungen", cookies: "Cookies" },
  },

  // the cards on /info and each article's title, description and byline tag (src/lib/articles.ts)
  articles: {
    market: {
      title: "Der Stellenmarkt nach Ländern: Was ein Monat Workog-Daten zeigt",
      summary: "Wo es die offenen Tech-Jobs und die Stellen für Ärztinnen und Ärzte gibt, welche Länder, Technologien und Fachgebiete von November bis Dezember 2026 gewachsen sind und wie viel des Wachstums von Jobbörsen kam.",
      tag: "Analysen",
    },
    openSource: {
      title: "Workog ist Open Source",
      summary: "Jeder Fetcher, jede Zählung und jede Seite von Workog liegt unter der MIT-Lizenz auf GitHub, zusammen mit den täglichen Stellendaten. Hier steht, was im Repository liegt und wie du es selbst ausführst.",
      tag: "Open Source",
    },
    ai: {
      title: "Verbinde deinen KI-Assistenten mit Workog",
      summary: "Füge den MCP-Server von Workog zu Claude, ChatGPT, Cursor oder einer anderen MCP-App hinzu und frag dann in deinen eigenen Worten nach Stellen. Kostenlos, ohne Konto, ohne Schlüssel.",
      tag: "KI & MCP",
    },
  },

  index: {
    title: "Info",
    description: "Anleitungen und Neuigkeiten von Workog: wie du mit deinem KI-Assistenten nach Stellen suchst, woher die Daten kommen und was neu ist.",
    lede: "Anleitungen und Neuigkeiten von Workog.",
    readMore: "Weiterlesen →",
  },

  ai: {
    title: "Workog mit KI nutzen",
    description: (techJobs: string, medicalJobs: string) =>
      `Verbinde Claude, ChatGPT, Cursor oder eine andere MCP-App mit Workog und frag nach Stellen: ${techJobs} Tech-Jobs und ${medicalJobs} Stellen für Ärztinnen und Ärzte, täglich aktualisiert. Kostenlos, ohne Konto.`,
    // HTML. `asOf` is the time of the last daily run, when there is one
    lede: (v: { techJobs: string; companies: string; medicalJobs: string; asOf?: string; mcpDocs: string }) =>
      `Frag deinen KI-Assistenten nach Stellen, und er durchsucht Workog für dich: ${v.techJobs} offene Tech-Jobs bei ${v.companies} Unternehmen und ${v.medicalJobs} offene Stellen für Ärztinnen und Ärzte in ganz Europa${v.asOf ? `, Stand ${v.asOf}` : ""}. Das läuft über den <a href="${v.mcpDocs}">MCP-Server</a> von Workog, mit dem sich jede App verbinden kann, die das Model Context Protocol spricht. Er ist kostenlos, ohne Konto und ohne Schlüssel.`,
    serverUrl: "Server-URL",
    jump: { connect: "Verbinden", ask: "Was du fragen kannst", tools: "Tools", how: "So funktioniert es", noMcp: "Ohne MCP" },
    connect: {
      heading: "Deine App verbinden",
      // menu names are the apps' own; keep them as the app shows them
      claude: {
        name: "Claude (Web, Desktop, Mobil)",
        steps: [
          "Öffne Settings → Connectors und wähle Add custom connector.",
          "Nenne ihn Workog und füge die Server-URL von unten ein. Lass die OAuth-Felder leer.",
          "Schalte Workog in einem Chat im Tools-Menü ein und frag nach Stellen.",
        ],
      },
      claudeCode: {
        name: "Claude Code",
        steps: ["Installiere das Plugin. Es bringt den Server und einen find-jobs-Skill mit und läuft auf deinem Rechner."],
        alt: "Oder füge nur den Server hinzu, per URL:",
      },
      chatgpt: {
        name: "ChatGPT",
        steps: [
          "Schalte unter Settings → Apps & Connectors → Advanced settings den Entwicklermodus ein.",
          "Lege einen Connector mit der Server-URL von unten und ohne Authentifizierung an.",
          "Wähle Workog in einem neuen Chat aus den Tools aus.",
        ],
      },
      cursor: {
        name: "Cursor, VS Code, Windsurf und andere MCP-Apps",
        steps: ["Trage Workog in die MCP-Konfiguration der App ein (bei Cursor: ~/.cursor/mcp.json). Apps, die nur lokale Server starten, können ihn mit Node 20 oder neuer aus dem Repository ausführen."],
        alt: "Lokaler Server statt der URL (nach dem Klonen von github.com/myorb/workog):",
      },
      note: "Die Menünamen ändern sich von App-Version zu App-Version; ist einer umgezogen, such in den Einstellungen der App nach „Connectors“, „MCP Servers“ oder „Tools“.",
    },
    ask: {
      heading: "Was du fragen kannst",
      text: "Sprich mit dem Assistenten so, wie du einen Recruiter briefen würdest: die Position, das Level, der Ort (oder remote) und was dir am wichtigsten ist. Der Assistent wählt die Filter, liest die vielversprechenden Anzeigen und kommt mit einer kurzen Liste und Links zur Bewerbung zurück.",
      // example requests, three for tech and three for medicine
      tech: [
        "Finde Senior-Stellen für TypeScript oder Node.js in Berlin oder remote in Deutschland, die diese Woche veröffentlicht wurden. Lies die besten fünf und sag mir, welche zu einem Principal Engineer passen.",
        "Welche Unternehmen suchen in Europa gerade die meisten Rust-Entwickler?",
        "Vergleiche die Remote-Engineering-Jobs bei Stripe, Cloudflare und Datadog: Wie viele sind offen, und welche Länder akzeptieren sie?",
      ],
      medicine: [
        "Oberarzt Kardiologie in Bayern: Was ist offen, und welche Kliniken suchen?",
        "Stellen als Consultant Anaesthetist im Vereinigten Königreich mit Gehaltsangabe. Sortiere nach Gehalt und gib mir die Links zur Bewerbung.",
        "Wo in Europa gibt es die meisten Stellen für Assistenzärztinnen und -ärzte in der Psychiatrie, und wie hat sich das im letzten Monat verändert?",
      ],
    },
    tools: {
      heading: "Tools, die der Assistent bekommt",
      tool: "Tool",
      does: "Was es tut",
      search_jobs: "Findet offene Stellen nach Wörtern im Titel, Unternehmen, Arbeitgeber, Land, Stadt, Remote, Technologie, Bereich, Anstellungsart, Fachgebiet, Karrierestufe, Bundesland und danach, wann Workog sie zuerst gesehen hat. Ein Filter nimmt mehrere Werte an (berlin, munich). Die Textsuche versteht „oder“, andere Schreibweisen (frontend, front-end) und Bezeichnungen in anderen Sprachen (Kardiologe), und wenn keine Stelle zu allem passt, kommen die ähnlichsten zurück. Liefert bis zu 50 pro Aufruf, jede Stelle mit ihrem Workog-Link.",
      get_job: "Liest eine Anzeige vollständig: Beschreibung, Arbeitgeber, Anstellungsart, Gehalt, falls angegeben, Daten und den Link zur Bewerbung auf der Seite des Arbeitgebers oder der Jobbörse. Sagt Bescheid, wenn die Stelle geschlossen wurde.",
      count_jobs: "Zählt die passenden Stellen, aufgeschlüsselt nach Unternehmen, Stadt, Land, Technologie, Fachgebiet, Karrierestufe und mehr. Listet außerdem die Werte auf, die ein Filter annimmt.",
      market_summary: "Die wichtigsten Zahlen von heute mit den Veränderungen über 30 Tage, jede zum Zitieren mit ihrer Workog-Seite verlinkt.",
      note: "Alle vier lesen nur. Der Server kann sich nicht auf Stellen bewerben, dich nirgends anmelden und keine Arbeitgeber kontaktieren.",
    },
    how: {
      heading: "So funktioniert es",
      // HTML, one list item each
      items: (v: { repo: string }) => [
        `<strong>Dieselben Daten wie auf der Website.</strong> Workog ruft einmal täglich Stellen von den eigenen Karriereseiten der Unternehmen, von Tech-Jobbörsen, öffentlichen Arbeitsvermittlungen (Bundesagentur für Arbeit, NHS Jobs, Arbetsförmedlingen, job-room.ch, EURES) und Klinikgruppen ab. Der Server durchsucht die offenen Stellen dieses Laufs, eine Stelle kann also inzwischen geschlossen sein; <code>get_job</code> sagt, wenn das so ist.`,
        `<strong>Bewirb dich auf der Seite des Arbeitgebers.</strong> Workog nimmt keine Bewerbungen an. Jede Anzeige verlinkt auf das Original, und dort bewirbst du dich.`,
        `<strong>Zahlen, die du zitieren kannst.</strong> Die Zahlen sind die offenen Stellen beim letzten täglichen Lauf von Workog, und <code>market_summary</code> liefert jede Zahl mit Datum und Seite.`,
        `<strong>Frag in jeder Sprache, die Anzeigen bleiben im Original.</strong> Frag in deiner Sprache. Medizinische Anzeigen sind oft auf Deutsch, Französisch oder Schwedisch, und der Assistent kann sie für dich zusammenfassen.`,
        `<strong>Von Grund auf privat.</strong> Keine Anmeldung und kein Schlüssel. Der Server liest die öffentlichen Stellendateien von Workog und speichert nicht, wonach du suchst. Für deinen Chat gelten weiterhin die Datenschutzbestimmungen deiner Assistenten-App.`,
        `<strong>Open Source.</strong> Der Server liegt unter <a href="${v.repo}">plugins/workog</a> auf GitHub.`,
      ],
    },
    noMcp: {
      heading: "Ohne MCP",
      text: "Für Assistenten, die im Web surfen, oder für deine eigenen Skripte:",
      llms: "eine Markdown-Übersicht der Website für Sprachmodelle.",
      llmsFull: "die wichtigsten Zahlen von heute als reiner Text.",
      api: "jede offene Stelle als JSON, je eine schlanke Zeile (Titel, Arbeitgeber, Orte, Tags, Daten), mit jedem täglichen Lauf aktualisiert.",
    },
  },

  openSource: {
    // HTML
    lede: (v: { jobs: string; repo: string; license: string }) =>
      `Alles, was Workog antreibt, ist öffentlich: der Code, der jeden Morgen ${v.jobs} offene Stellen abruft, die Regeln, die entscheiden, wann eine Stelle geschlossen ist, die Website, die Berichte und der MCP-Server. Die Daten ebenfalls: Sie werden nach jedem täglichen Lauf ins Repository committet. Alles liegt auf <a href="${v.repo}">github.com/myorb/workog</a> unter der <a href="${v.license}">MIT-Lizenz</a>.`,
    openOnGithub: "Auf GitHub öffnen",
    why: {
      heading: "Warum es offen ist",
      text: [
        "Eine Stellenseite stellt Behauptungen auf: Diese Stelle ist noch offen, dieses Unternehmen hat 400 offene Stellen, Kardiologie-Stellen sind diesen Monat um 15 % gestiegen. Liegen Code und Daten offen, kann jeder nachprüfen, wie jede dieser Zahlen gezählt wird, den Tag finden, an dem eine Stelle zum ersten Mal auftauchte, oder sehen, warum eine Quelle auf den Vortag zurückgefallen ist. Sieht eine Zahl falsch aus, steht der Grund im Repository.",
        "Außerdem lässt sich so leicht auf Workog aufbauen. Der Stellenindex, die täglichen Momentaufnahmen und der MCP-Server stehen zur Wiederverwendung bereit, und ein Unternehmen hinzuzufügen ist eine Änderung von einer Zeile.",
      ],
    },
    parts: {
      heading: "Was im Repository liegt",
      path: "Pfad",
      what: "Was es ist",
      fetchers: "Ein Modul pro Quelle. Karriereplattformen (Greenhouse, Ashby, Lever, SmartRecruiters, Workday, Eightfold), die eigenen Seiten der großen Unternehmen (Amazon, Apple, Google), Jobbörsen (Arbeitnow, We Work Remotely, Working Nomads), öffentliche Arbeitsvermittlungen (Bundesagentur für Arbeit, NHS Jobs, EURES, Arbetsförmedlingen, job-room.ch) und Klinikgruppen.",
      fetch: "Die tägliche Pipeline: abrufen, normalisieren, validieren, mit dem Vortag zusammenführen, schreiben.",
      data: "Die Daten selbst, jeden Tag committet: offene Stellen pro Quelle, geschlossene Stellen in einem dauerhaften Archiv und eine Momentaufnahme der Zahlen am Ende jedes Tages.",
      src: "Die Astro-Website: eine vorgerenderte Seite pro Stelle und die Übersichtsseiten, auf Englisch, Ukrainisch, Spanisch, Deutsch und Französisch.",
      jobIndex: "Der Index der offenen Stellen unter /api/v1: jede offene Stelle als schlanke JSON-Zeile.",
      plugin: "Der MCP-Server und das Claude-Code-Plugin, mit denen ein KI-Assistent Workog durchsuchen kann.",
      // HTML
      note: (v: { companies: string; file: string }) =>
        `Der Tech-Bereich liest die Karriereseiten und Jobbörsen von ${v.companies} Unternehmen direkt aus. Jede Quelle ist in <a href="${v.file}"><code>data/companies.json</code></a> konfiguriert.`,
    },
    day: {
      heading: "So läuft ein Tag ab",
      steps: [
        { time: "05:00 UTC", text: "Ein GitHub-Actions-Workflow startet und ruft alle Quellen ab, zwölf gleichzeitig, die größten zuerst." },
        { time: "Prüfungen", text: "Eine Quelle, die fehlschlägt, nichts zurückgibt, unter die Hälfte der Stellen vom Vortag fällt oder bei der mehr als ein Fünftel der Stellen die Validierung nicht besteht, behält die Datei vom Vortag, und eine Warnmeldung geht raus." },
        { time: "Zusammenführen", text: "Neue Stellen kommen hinzu. Eine Stelle wird erst geschlossen, wenn sie in zwei erfolgreichen Läufen hintereinander gefehlt hat; so schließt eine Jobbörse, die zufällig Stellen auslässt, diese nicht versehentlich." },
        { time: "Commit", text: "Die geänderten Dateien in data/ werden auf main committet. Hat sich nichts geändert, endet der Lauf hier." },
        { time: "Deployment", text: "DigitalOcean App Platform führt die Tests aus, baut die statische Website und stellt sie bereit. Schlägt ein Test fehl, bleibt die vorherige Version online." },
        { time: "Ping", text: "Sobald die neue Version live ist, gehen die geänderten Stellen-URLs an IndexNow und die Indexing API von Google." },
      ],
      after: "Eine geschlossene Stelle behält ihre Seite 14 Tage lang, als geschlossen markiert, und wandert dann ins Archiv, wo sie bleibt. Wird sie wieder geöffnet, bekommt sie ihre alte Seite und ihr Datum der ersten Sichtung zurück. Tägliche Momentaufnahmen werden nie gelöscht, der Bericht eines abgeschlossenen Monats zeigt also für immer dieselben Zahlen.",
    },
    run: {
      heading: "Selbst ausführen",
      // HTML
      text: (v: { bun: string }) =>
        `Du brauchst <a href="${v.bun}">Bun</a>. Der Stack besteht aus TypeScript, Astro und zod, dazu GitHub Actions für den täglichen Lauf und DigitalOcean App Platform fürs Hosting.`,
      // the comments after each shell command
      comments: {
        fetch: "ein paar Unternehmen abrufen (oder alle, ohne Namen)",
        build: "die Website nach dist/ vorrendern",
        preview: "sie auf localhost:4321 ausliefern",
        test: "Unit-Tests der Pipeline",
      },
      // HTML
      readme: (v: { readme: string }) =>
        `Die <a href="${v.readme}">README</a> erklärt den Rest: den täglichen Workflow, die Dateistruktur, wie große Unternehmen abgerufen werden und wie der MCP-Server gebaut wird.`,
    },
    contribute: {
      heading: "Mitmachen",
      // HTML, each followed on the page by nothing but the first, which is followed by a code sample
      company: `<strong>Ein Unternehmen hinzufügen.</strong> Stellt es über Greenhouse, Ashby, Lever, SmartRecruiters, Workday oder Eightfold ein, ist das ein Eintrag in <code>data/companies.json</code>:`,
      source: `<strong>Eine Quelle hinzufügen.</strong> Eine neue Karriereplattform, Jobbörse oder öffentliche Arbeitsvermittlung ist ein Modul in <code>scripts/fetchers/</code>, das Stellen im gemeinsamen Schema zurückgibt.`,
      language: (v: { messages: string }) =>
        `<strong>Eine Sprache verbessern.</strong> Die Texte der Oberfläche liegen für jede Sprache in einer Datei unter <a href="${v.messages}"><code>src/lib/messages/</code></a>.`,
      problem: (v: { issues: string }) =>
        `<strong>Ein Problem melden.</strong> Eine falsche Zahl, eine Stelle, die sich nicht schließt, ein fehlender Arbeitgeber: <a href="${v.issues}">Eröffne ein Issue</a>.`,
    },
    // HTML
    next: (v: { ai: string }) => `Du möchtest Workog aus Claude, ChatGPT oder Cursor durchsuchen? Lies <a href="${v.ai}">Verbinde deinen KI-Assistenten mit Workog</a>.`,
  },

  // /info/job-market-by-country. Percent changes arrive signed and with their sign: "+12%", "−3%"
  market: {
    figures: (from: string, to: string) => `Zahlen vom ${from} bis ${to}`,
    lede: (v: { end: string; base: string; techChange: string; techOpen: string; medChange: string; medOpen: string }) =>
      `Workog zählt am Ende jedes Tages alle offenen Stellen, die es listet. Vom ${v.base} bis zum ${v.end} stieg die Zahl der offenen Tech-Jobs auf ${v.techOpen} (${v.techChange}) und die der offenen Stellen für Ärztinnen und Ärzte auf ${v.medOpen} (${v.medChange}). Der größte Teil des Wachstums bei den Tech-Jobs kam von den Jobbörsen, die Workog ausliest, und nicht von den eigenen Karriereseiten der Unternehmen, und am stärksten war es in Europa.`,
    kpis: {
      techJobs: "offene Tech-Jobs",
      inUs: "davon in den Vereinigten Staaten",
      usJobs: (change: string) => `${change} US-Jobs`,
      europe: "Tech-Jobs in Europa",
      doctors: "offene Stellen für Ärztinnen und Ärzte",
      inDays: (change: string, days: number) => `${change} in ${days} ${days === 1 ? "Tag" : "Tagen"}`,
    },
    countries: {
      heading: "Tech-Jobs nach Land",
      text: (v: { usShare: number; europeFrom: number; europeTo: number }) =>
        `Auf die Vereinigten Staaten entfallen ${v.usShare} % der Tech-Jobs, die Workog listet, weil die meisten Unternehmen, die es ausliest, amerikanisch sind und die meisten ihrer Stellen dort ausschreiben. Der Anteil Europas veränderte sich von ${v.europeFrom} % auf ${v.europeTo} %.`,
      note: (end: string, base: string) => `Offene Tech-Jobs am ${end} und die Veränderung seit dem ${base}. Eine Stelle, die in mehreren Ländern ausgeschrieben ist, zählt in jedem einmal.`,
      // shown in place of a change for a row with no earlier count
      new: "neu",
      grew: "Am schnellsten gewachsen",
      grewNote: "Länder mit mindestens 200 Stellen zu Beginn",
      shrank: "Am stärksten geschrumpft",
      shrankNote: "Gleicher Schwellenwert",
    },
    boards: {
      heading: "Jobbörsen und Karriereseiten im Vergleich",
      // HTML. `boards` is a list of linked board names, each with its change
      text: (v: { growth: string; boardGrowth: string; boardShare: number; boards: string; directChange: string; directFrom: string; directTo: string }) =>
        `Workog liest zwei Arten von Quellen aus: die eigenen Karriereseiten der Unternehmen und Jobbörsen, die viele Arbeitgeber listen. Von den ${v.growth} zusätzlichen Tech-Jobs kamen ${v.boardGrowth} (${v.boardShare} %) von den Jobbörsen: ${v.boards}. Die Zahl der Stellen auf den eigenen Karriereseiten der Unternehmen stieg von ${v.directFrom} auf ${v.directTo} (${v.directChange}).`,
      remote: (v: { from: string; to: string; change: string; share: number }) =>
        `Arbeitnow listet überwiegend Stellen in Deutschland und We Work Remotely nur Remote-Jobs, was zu einem guten Teil erklärt, warum Deutschland und die Zahl der Remote-Jobs schneller gewachsen sind als der Rest. Die Zahl der Remote-Jobs veränderte sich von ${v.from} auf ${v.to} (${v.change}), das sind ${v.share} % aller offenen Tech-Jobs. Ein Teil des Wachstums einer Jobbörse entsteht dadurch, dass sie mehr vom Markt abdeckt, nicht dadurch, dass Arbeitgeber mehr einstellen.`,
      adding: "Unternehmen mit dem größten Stellenzuwachs",
      cutting: "Unternehmen mit dem größten Stellenabbau",
    },
    technologies: {
      heading: "Technologien",
      // HTML. `fastest` is a list of linked technology names, each with its change
      text: (v: { first: string; firstCount: string; second: string; third: string; fastest: string }) =>
        `${v.first} wird in den meisten Anzeigen genannt (${v.firstCount}), danach folgen ${v.second} und ${v.third}. Unter den Technologien mit mindestens 500 Anzeigen am schnellsten gewachsen: ${v.fastest}.`,
    },
    doctors: {
      heading: "Stellen für Ärztinnen und Ärzte nach Land",
      text: (v: { first: string; firstCount: string; second: string; secondCount: string }) =>
        `Der Bereich für Ärztinnen und Ärzte stützt sich auf Europas öffentliche Arbeitsvermittlungen und Klinikgruppen, seine Landkarte sieht also ganz anders aus als die der Tech-Jobs. An der Spitze: ${v.first} mit ${v.firstCount} offenen Stellen, danach ${v.second} mit ${v.secondCount}.`,
      note: (end: string, base: string) => `Offene Stellen für Ärztinnen und Ärzte am ${end} und die Veränderung seit dem ${base}.`,
      // HTML. `top` is a specialty name; `fastest` is a list of linked specialty names, each with its change
      specialties: (v: { top: string; topCount: string; fastest: string }) =>
        `Die meisten offenen Stellen gibt es im Fachgebiet ${v.top} (${v.topCount}). Unter den Fachgebieten mit mindestens 300 Stellen am schnellsten gewachsen: ${v.fastest}.`,
    },
    how: {
      heading: "So liest du diese Zahlen",
      // HTML, one list item each
      items: (v: { sources: string; boards: number; start: string; openSource: string }) => [
        `<strong>Offene Stellen, keine Einstellungen.</strong> Eine Zahl gibt an, wie viele Anzeigen am Ende eines Tages offen waren. Ein Unternehmen kann eine Stelle besetzen und die Anzeige stehen lassen oder einstellen, ohne auszuschreiben.`,
        `<strong>Nur die Quellen, die Workog ausliest.</strong> ${v.sources} Tech-Quellen, überwiegend große Unternehmen mit Sitz in den USA sowie ${v.boards} Jobbörsen, und Europas öffentliche Arbeitsvermittlungen für Ärztinnen und Ärzte. Länder, in denen diese Quellen wenig ausschreiben, wirken kleiner als ihr tatsächlicher Markt.`,
        `<strong>Gleiches mit Gleichem.</strong> Veränderungen werden nie über einen Tag hinweg verglichen, an dem bei Workog Quellen hinzukamen oder wegfielen; deshalb beginnt dieser Artikel am ${v.start}.`,
        `<strong>Prüf sie selbst nach.</strong> Die täglichen Momentaufnahmen hinter jeder Zahl liegen im <a href="${v.openSource}">Open-Source-Repository</a> unter <code>data/history</code>.`,
      ],
    },
    more: {
      heading: "Die Zahlen weiterverfolgen",
      // HTML, one list item each
      items: (v: { analytics: string; techReport: string; medReport: string; locations: string; medLocations: string; ai: string }) => [
        `<a href="${v.analytics}">Tech-Analysen</a>: tägliche Trends nach Unternehmen, Technologie und Land`,
        `<a href="${v.techReport}">Bericht zum Tech-Arbeitsmarkt</a> und <a href="${v.medReport}">Bericht zum Ärzte-Stellenmarkt</a> für diesen Monat, täglich aktualisiert`,
        `<a href="${v.locations}">Tech-Jobs nach Standort</a> und <a href="${v.medLocations}">Medizin-Jobs nach Standort</a>`,
        `Oder frag deinen Assistenten, nachdem du ihn <a href="${v.ai}">mit Workog verbunden</a> hast: „Wie hat sich die Zahl der Tech-Jobs in Deutschland diesen Monat verändert?“`,
      ],
    },
  },

  privacy: {
    title: "Datenschutzerklärung",
    description: "Was die Website und der MCP-Server von Workog erheben, warum, wer es sonst noch erhält, wie lange es gespeichert wird und was du dagegen tun kannst.",
    // HTML
    lede: `Workog listet offene Stellen. Du brauchst kein Konto, um es zu nutzen, und es fragt nie nach deinem Namen, deiner E-Mail-Adresse, deinem Lebenslauf oder anderen persönlichen Angaben. Diese Erklärung gilt für die Website unter workog.com und für den Workog-MCP-Server unter <code>https://workog.com/mcp</code>, über den KI-Assistenten wie ChatGPT und Claude Workog durchsuchen.`,
    short: {
      heading: "Kurz gesagt",
      // HTML, one list item each
      items: [
        `<strong>Der MCP-Server speichert nicht, wonach du suchst.</strong> Er beantwortet jede Anfrage und vergisst sie. Er setzt keine Cookies und hat keine Konten.`,
        `<strong>Die Website nutzt Google Analytics nur, wenn du es im Cookie-Hinweis akzeptierst.</strong> Es zählt Besuche und zeigt, welche Seiten genutzt werden.`,
        `<strong>Workog verkauft keine Daten</strong> und nutzt sie nicht für Werbeprofile.`,
        `<strong>Du bewirbst dich auf der Seite des Arbeitgebers</strong>, nicht auf Workog, daher erhält Workog nie eine Bewerbung.`,
      ],
    },
    mcp: {
      heading: "Der MCP-Server (ChatGPT, Claude und andere KI-Assistenten)",
      text: "Wenn du deinen Assistenten nach Stellen fragst, schickt er Workog eine Tool-Anfrage: zum Beispiel eine Suche nach „Senior Backend Engineer“ in Berlin oder die ID einer Stelle, die gelesen werden soll. Workog verwendet diese Anfrage nur, um die passenden Stellen zu finden und zurückzuschicken.",
      // HTML, one list item each
      items: [
        `<strong>Was Workog erhält:</strong> die Suchbegriffe und Filter, die der Assistent zu senden beschließt (Position, Ort, Technologie, Fachgebiet, Unternehmen und so weiter), sowie die technischen Angaben, die jede Web-Anfrage mit sich bringt, etwa eine IP-Adresse und die Uhrzeit. Workog erhält weder deinen Chat noch deinen Namen noch dein Konto beim Assistenten.`,
        `<strong>Was Workog speichert:</strong> nichts von der Suche. Anfragen werden im Arbeitsspeicher verarbeitet und weder in eine Datenbank noch in ein Protokoll der Suchanfragen geschrieben. Schlägt eine Anfrage fehl, wird eine technische Fehlermeldung protokolliert, damit der Fehler behoben werden kann.`,
        `<strong>Keine Anmeldung, keine Cookies, kein Tracking.</strong> Der Server identifiziert dich nicht, verknüpft deine Anfragen nicht miteinander und erstellt kein Profil.`,
      ],
      // HTML
      after: (v: { openai: string; anthropic: string }) =>
        `Deine Assistenten-App verarbeitet dein Gespräch nach ihrer eigenen Datenschutzerklärung, zum Beispiel der von <a href="${v.openai}">OpenAI</a> oder der von <a href="${v.anthropic}">Anthropic</a>. Bitte gib in eine Stellensuche keine persönlichen Angaben wie Gesundheitsinformationen oder Ausweisnummern ein: Workog braucht sie nicht.`,
    },
    website: {
      heading: "Die Website",
      // HTML, one list item each
      items: (v: { google: string; cookies: string }) => [
        `<strong>Google Analytics, nur mit deiner Einwilligung.</strong> Der Cookie-Hinweis fragt, bevor irgendetwas geladen wird. Wenn du akzeptierst, setzt Google Analytics Cookies und sendet Google die Seiten, die du ansiehst, deinen Browser- und Gerätetyp, die Seite, von der du gekommen bist, deinen ungefähren Standort und, daraus abgeleitet, deine IP-Adresse. Workog nutzt das, um zu sehen, welche Seiten genutzt werden und woher die Besuche kommen. Google verarbeitet es nach der <a href="${v.google}">Datenschutzerklärung von Google</a>.`,
        `<strong>Deine Entscheidung.</strong> Dein Browser speichert deine Antwort als <code>analytics-consent</code> im lokalen Speicher, damit der Hinweis nicht wieder erscheint. Sie verlässt dein Gerät nie. Wenn du ablehnst, wird Google Analytics gar nicht erst geladen.`,
        `<strong>Einstellungen.</strong> Ein Cookie namens <code>list-sort</code> merkt sich, ob du Listen nach den meisten Jobs oder von A–Z sortierst. Es enthält nur diese Auswahl. Alle Cookies und gespeicherten Einstellungen sind auf der Seite <a href="${v.cookies}">Cookie-Einwilligung</a> aufgeführt.`,
        `<strong>Links nach außen.</strong> Stellenseiten verlinken auf die eigene Anzeige des Arbeitgebers oder der Jobbörse, und manche Seiten zeigen eine gekennzeichnete Anzeige für cvsha.com oder taskek.com. An diese Seiten wird nichts gesendet, solange du nicht klickst; wenn du klickst, gelten deren eigene Datenschutzerklärungen. Der Link der Anzeige trägt Kampagnen-Tags, die angeben, von welcher Workog-Platzierung du gekommen bist, nicht, wer du bist.`,
      ],
    },
    postings: {
      heading: "Stellenanzeigen",
      // HTML
      text: (v: { email: string; issues: string }) =>
        `Workog veröffentlicht Stellenanzeigen erneut, die Arbeitgeber und öffentliche Arbeitsvermittlungen veröffentlicht haben, mit einem Link zum Original. Eine Anzeige kann einen Recruiter oder eine Ansprechperson nennen, weil der Arbeitgeber das so angegeben hat. Wenn du in einer Anzeige genannt wirst und möchtest, dass sie von Workog entfernt wird, schreib eine E-Mail an <a href="mailto:${v.email}">${v.email}</a> oder <a href="${v.issues}">eröffne ein Issue</a> mit dem Link zur Stelle, und sie wird entfernt.`,
    },
    recipients: {
      heading: "Wer sonst noch Daten erhält",
      who: "Wer",
      whatFor: "Wofür",
      digitalOcean: "Hostet die Website und den MCP-Server und verarbeitet deshalb jede Anfrage, einschließlich der IP-Adressen, um den Dienst bereitzustellen und zu schützen.",
      google: "Google Analytics auf der Website, wie oben beschrieben.",
      after: "Workog verkauft oder vermietet keine personenbezogenen Daten und gibt sie über die oben genannten Unternehmen hinaus nur weiter, wenn das Gesetz es verlangt.",
    },
    retention: {
      heading: "Wie lange Daten gespeichert werden",
      // HTML, one list item each
      items: [
        `<strong>MCP-Suchanfragen:</strong> werden nicht gespeichert. Jede Anfrage ist weg, sobald sie beantwortet wurde.`,
        `<strong>Fehlerprotokolle und Anfrageprotokolle des Hostings:</strong> werden nur so lange aufbewahrt, wie die Protokollaufbewahrung von DigitalOcean dauert, und dann automatisch gelöscht.`,
        `<strong>Google Analytics:</strong> höchstens 14 Monate, das Längste, was Google Analytics erlaubt; Berichte zeigen immer nur Gesamtzahlen.`,
      ],
    },
    choices: {
      heading: "Deine Wahlmöglichkeiten",
      // HTML, one list item each. "Cookie settings" is the footer button's label (cookieSettings in ../en.ts)
      items: (v: { email: string; issues: string }) => [
        `Der MCP-Server funktioniert ohne jegliche personenbezogene Daten. Du kannst ihn jederzeit in den Einstellungen deiner Assistenten-App von deinem Assistenten trennen.`,
        `Google Analytics läuft nur, wenn du es akzeptierst. Du kannst deine Antwort jederzeit über <strong>Cookie-Einstellungen</strong> am Ende jeder Seite ändern; wenn du deine Einwilligung widerrufst, wird es nicht mehr geladen. Workog funktioniert ohne es genauso.`,
        `Du kannst fragen, welche Daten Workog über dich hat, oder verlangen, dass sie berichtigt oder gelöscht werden, indem du eine E-Mail an <a href="mailto:${v.email}">${v.email}</a> schreibst oder <a href="${v.issues}">ein Issue eröffnest</a>. Wenn du in der EU oder im Vereinigten Königreich bist, hast du außerdem das Recht, dich bei deiner Datenschutzbehörde zu beschweren.`,
      ],
    },
    changes: {
      heading: "Änderungen",
      // HTML
      text: (v: { history: string }) =>
        `Wenn sich diese Erklärung ändert, wird die neue Fassung hier mit einem neuen Datum veröffentlicht. Der Verlauf aller Änderungen ist im <a href="${v.history}">Repository</a> öffentlich einsehbar.`,
    },
    contact: {
      heading: "Kontakt",
      // HTML
      text: (v: { email: string; issues: string }) =>
        `Fragen zu dieser Erklärung oder zu deinen Daten: <a href="mailto:${v.email}">${v.email}</a> oder <a href="${v.issues}">github.com/myorb/workog/issues</a>.`,
    },
    // HTML
    next: (v: { terms: string; cookies: string; ai: string }) =>
      `Siehe auch die <a href="${v.terms}">Nutzungsbedingungen</a>, die Seite <a href="${v.cookies}">Cookie-Einwilligung</a> und <a href="${v.ai}">wie du deinen KI-Assistenten mit Workog verbindest</a>.`,
  },

  terms: {
    title: "Nutzungsbedingungen",
    description: "Die Bedingungen für die Nutzung der Website, der Stellendaten, der API und des MCP-Servers von Workog.",
    // HTML
    lede: `Diese Bedingungen gelten für workog.com, den Stellenindex unter <code>/api/v1</code> und den Workog-MCP-Server unter <code>https://workog.com/mcp</code>. Indem du eines davon nutzt, stimmst du diesen Bedingungen zu.`,
    what: {
      heading: "Was Workog ist",
      text: "Workog ist eine kostenlose Liste offener Stellen, die nur gelesen werden kann und einmal täglich von den Karriereseiten der Unternehmen, von Jobbörsen und öffentlichen Arbeitsvermittlungen zusammengetragen wird. Es nimmt keine Bewerbungen an, meldet dich nirgends an und kontaktiert keine Arbeitgeber. Du bewirbst dich auf der eigenen Seite des Arbeitgebers oder der Jobbörse, zu deren Bedingungen.",
    },
    information: {
      heading: "Die Stelleninformationen",
      items: [
        "Die Anzeigen sind der eigene Text der Arbeitgeber und werden so gezeigt, wie sie veröffentlicht wurden. Workog prüft sie nicht und kann nicht zusichern, dass sie richtig, vollständig oder noch offen sind: Eine Stelle kann zwischen zwei täglichen Läufen geschlossen werden.",
        "Zahlen und Berichte beschreiben die Stellen, die Workog bei einem bestimmten Lauf gefunden hat, nicht den gesamten Stellenmarkt.",
        "Nichts auf Workog ist eine Karriere-, Rechts- oder Finanzberatung. Prüf die Originalanzeige, bevor du dich bewirbst.",
      ],
    },
    api: {
      heading: "Nutzung der API und des MCP-Servers",
      // HTML, one list item each
      items: (v: { license: string }) => [
        `Nutze sie in einem angemessenen Umfang. Versuch nicht, den Dienst zu überlasten, zu stören oder zu umgehen, und nutze ihn nicht, um Spam zu versenden, oder für irgendetwas Rechtswidriges.`,
        `Der Dienst kann sich ohne Ankündigung ändern, langsamer werden oder eingestellt werden, und der Zugang kann für jeden gesperrt werden, der ihn missbraucht.`,
        `<a href="${v.license}">Code und Daten</a> sind unter der MIT-Lizenz offen. Stellenanzeigen bleiben das Werk der Arbeitgeber, die sie veröffentlicht haben.`,
      ],
    },
    warranty: {
      heading: "Keine Gewährleistung",
      text: "Workog wird „wie besehen“ bereitgestellt, ohne Gewährleistungen jeglicher Art. Soweit das Gesetz es zulässt, haftet Workog nicht für Schäden, die daraus entstehen, dass du es nutzt oder dich auf seine Informationen verlässt, einschließlich einer Stelle, die sich als geschlossen, geändert oder anders als erwartet herausstellt.",
    },
    privacy: {
      heading: "Datenschutz",
      // HTML
      text: (v: { privacy: string }) => `Wie Workog mit Daten umgeht, steht in der <a href="${v.privacy}">Datenschutzerklärung</a>.`,
    },
    changes: {
      heading: "Änderungen und Kontakt",
      // HTML
      text: (v: { email: string; issues: string }) =>
        `Neue Fassungen dieser Bedingungen werden hier mit einem neuen Datum veröffentlicht. Fragen oder Probleme: <a href="mailto:${v.email}">${v.email}</a> oder <a href="${v.issues}">github.com/myorb/workog/issues</a>.`,
    },
  },

  cookies: {
    // the page's title is cookieLink in ../en.ts ("Cookie consent")
    description: "Welche Cookies und welchen Browserspeicher Workog nutzt, wofür jeder Eintrag da ist, wie lange er bestehen bleibt und wie du deine Entscheidung änderst.",
    lede: "Workog funktioniert ohne Cookies. Es speichert ein paar kleine Einstellungen in deinem Browser, damit sich die Website deine Auswahl merkt, und es nutzt Cookies von Google Analytics nur, wenn du sie im Cookie-Hinweis erlaubst.",
    choice: {
      heading: "Deine Entscheidung",
      // HTML. "Accept", "Decline" and "Cookie settings" are the buttons' labels (cookieOk, cookieNo, cookieSettings in ../en.ts)
      accept: `<strong>Akzeptieren</strong> lädt Google Analytics, das die unten unter „Analyse“ aufgeführten Cookies setzt.`,
      decline: `<strong>Ablehnen</strong> lässt Google Analytics ausgeschaltet. An Google wird nichts gesendet, und die Website funktioniert genauso.`,
      // HTML. `open` is a button that opens the cookie settings, labelled with `openSettings`
      change: (v: { open: string }) =>
        `Du kannst deine Antwort jederzeit ändern: ${v.open}, oder nutze <strong>Cookie-Einstellungen</strong> am Ende jeder Seite.`,
      openSettings: "Cookie-Einstellungen öffnen",
    },
    table: { name: "Name", type: "Art", setBy: "Gesetzt von", whatFor: "Wofür", lasts: "Dauer" },
    necessary: {
      heading: "Notwendig: immer aktiv",
      text: "Diese merken sich nur Einstellungen, die du gewählt hast. Sie verlassen dein Gerät nie, außer als Teil normaler Anfragen an workog.com, und sie identifizieren dich nicht.",
      localStorage: "Lokaler Speicher",
      cookie: "Cookie",
      consent: "Deine Antwort auf den Cookie-Hinweis, damit er nicht noch einmal fragt.",
      consentLasts: "Bis du ihn löschst",
      sort: "Ob Listen nach den meisten Jobs (∑) oder von A–Z sortiert werden, damit jede Seite deine Auswahl verwendet.",
      sortLasts: "1 Jahr",
    },
    analytics: {
      heading: "Analyse: nur, wenn du akzeptierst",
      // HTML
      text: (v: { privacy: string; cookies: string }) =>
        `Google Analytics zählt Besuche und zeigt, welche Seiten genutzt werden und woher die Besucher kommen. Workog sieht sich immer nur Gesamtzahlen an. Google verarbeitet die Daten nach der <a href="${v.privacy}">Datenschutzerklärung von Google</a>; siehe auch <a href="${v.cookies}">wie Google Cookies verwendet</a>.`,
      ga: "Unterscheidet Besuche aus demselben Browser voneinander.",
      gaId: "Verfolgt den aktuellen Besuch.",
      lasts: "2 Jahre",
      after: "Wenn du ablehnst oder deine Einwilligung später widerrufst, wird Google Analytics nicht geladen und setzt diese Cookies nicht. Cookies, die es vor deinem Widerruf gesetzt hat, bleiben in deinem Browser, bis sie ablaufen oder du sie in den Einstellungen deines Browsers löschst.",
    },
    ads: {
      heading: "Keine Werbe-Cookies",
      text: "Workog verwendet keine Werbe- oder Social-Media-Cookies. Manche Seiten zeigen eine gekennzeichnete Anzeige für cvsha.com oder taskek.com; sie ist ein einfacher Link, und an diese Seiten wird nichts gesendet, solange du nicht darauf klickst.",
    },
    changes: {
      heading: "Änderungen und Kontakt",
      // HTML
      text: (v: { history: string; email: string; issues: string }) =>
        `Wenn sich die Cookies ändern, die Workog verwendet, wird diese Seite mit einem neuen Datum aktualisiert; jede Änderung ist im <a href="${v.history}">Repository</a> öffentlich einsehbar. Fragen: <a href="mailto:${v.email}">${v.email}</a> oder <a href="${v.issues}">github.com/myorb/workog/issues</a>.`,
    },
    // HTML
    next: (v: { privacy: string; terms: string }) =>
      `Siehe auch die <a href="${v.privacy}">Datenschutzerklärung</a> und die <a href="${v.terms}">Nutzungsbedingungen</a>.`,
  },
} satisfies InfoMessages;
