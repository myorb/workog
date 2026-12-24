import type { InfoMessages } from "./en.ts";

/**
 * The text of the pages under /info, one catalog per language like ../en.ts.
 *
 * Strings marked "HTML" are put on the page as markup: they may hold <strong>, <code> and <a>,
 * and the page escapes every value it passes in. All other strings are plain text.
 * Numbers and dates arrive already formatted for the language.
 */

export const es = {
  // shared by every info page
  common: {
    copy: "Copiar",
    copied: "Copiado",
    selectAndCopy: "Selecciona y copia",
    onThisPage: "En esta página",
    // footer links (src/layouts/Base.astro)
    footer: { ai: "Usar con IA", privacy: "Privacidad", terms: "Términos", cookies: "Cookies" },
  },

  // the cards on /info and each article's title, description and byline tag (src/lib/articles.ts)
  articles: {
    market: {
      title: "El mercado laboral por países: qué muestra un mes de datos de Workog",
      summary: "Dónde están los empleos tecnológicos y los empleos para médicos abiertos, qué países, tecnologías y especialidades crecieron de noviembre a diciembre de 2026 y cuánto de ese crecimiento vino de los portales de empleo.",
      tag: "Analítica",
    },
    openSource: {
      title: "Workog es de código abierto",
      summary: "Cada módulo de descarga, cada recuento y cada página de Workog están en GitHub bajo la licencia MIT, junto con los datos diarios de empleos. Esto es lo que hay en el repositorio y cómo ejecutarlo.",
      tag: "Código abierto",
    },
    ai: {
      title: "Conecta tu asistente de IA a Workog",
      summary: "Añade el servidor MCP de Workog a Claude, ChatGPT, Cursor o cualquier app MCP y pídele empleos con tus propias palabras. Gratis, sin cuenta y sin clave.",
      tag: "IA y MCP",
    },
  },

  index: {
    title: "Info",
    description: "Guías y novedades de Workog: cómo buscar empleos con tu asistente de IA, de dónde vienen los datos y qué hay de nuevo.",
    lede: "Guías y novedades de Workog.",
    readMore: "Leer más →",
  },

  ai: {
    title: "Usa Workog con IA",
    description: (techJobs: string, medicalJobs: string) =>
      `Conecta Claude, ChatGPT, Cursor o cualquier app MCP a Workog y pídele empleos: ${techJobs} empleos tecnológicos y ${medicalJobs} empleos para médicos, actualizados a diario. Gratis y sin cuenta.`,
    // HTML. `asOf` is the time of the last daily run, when there is one
    lede: (v: { techJobs: string; companies: string; medicalJobs: string; asOf?: string; mcpDocs: string }) =>
      `Pídele empleos a tu asistente de IA y él buscará en Workog por ti: ${v.techJobs} empleos tecnológicos abiertos en ${v.companies} empresas y ${v.medicalJobs} empleos abiertos para médicos en toda Europa${v.asOf ? `, a fecha de ${v.asOf}` : ""}. Funciona a través del <a href="${v.mcpDocs}">servidor MCP</a> de Workog, al que puede conectarse cualquier app compatible con el Model Context Protocol. Es gratis, sin cuenta y sin clave.`,
    serverUrl: "URL del servidor",
    jump: { connect: "Conectar", ask: "Qué pedir", tools: "Herramientas", how: "Cómo funciona", noMcp: "Sin MCP" },
    connect: {
      heading: "Conecta tu app",
      // menu names are the apps' own; keep them as the app shows them
      claude: {
        name: "Claude (web, escritorio, móvil)",
        steps: [
          "Abre Settings → Connectors y elige Add custom connector.",
          "Ponle el nombre Workog y pega la URL del servidor que aparece abajo. Deja vacíos los campos de OAuth.",
          "En un chat, activa Workog en el menú de herramientas y pide empleos.",
        ],
      },
      claudeCode: {
        name: "Claude Code",
        steps: ["Instala el plugin. Incluye el servidor y una skill find-jobs, y se ejecuta en tu equipo."],
        alt: "O añade solo el servidor, por URL:",
      },
      chatgpt: {
        name: "ChatGPT",
        steps: [
          "Activa el modo desarrollador en Settings → Apps & Connectors → Advanced settings.",
          "Crea un conector con la URL del servidor que aparece abajo y sin autenticación.",
          "Elige Workog entre las herramientas en un chat nuevo.",
        ],
      },
      cursor: {
        name: "Cursor, VS Code, Windsurf y otras apps MCP",
        steps: ["Añade Workog a la configuración MCP de la app (en Cursor, ~/.cursor/mcp.json). Las apps que solo inician servidores locales pueden ejecutarlo desde el repositorio con Node 20 o posterior."],
        alt: "Servidor local en lugar de la URL (después de clonar github.com/myorb/workog):",
      },
      note: "Los nombres de los menús cambian entre versiones de las apps; si alguno se ha movido, busca «connectors», «MCP servers» o «tools» en la configuración de la app.",
    },
    ask: {
      heading: "Qué pedir",
      text: "Háblale como le explicarías a un reclutador lo que buscas: el puesto, el nivel, dónde (o en remoto) y qué es lo más importante para ti. El asistente elige los filtros, lee las ofertas más prometedoras y te devuelve una lista corta con enlaces para postularte.",
      // example requests, three for tech and three for medicine
      tech: [
        "Busca puestos sénior de TypeScript o Node.js en Berlín o en remoto en Alemania, publicados esta semana. Lee los cinco mejores y dime cuáles encajan con un principal engineer.",
        "¿Qué empresas están contratando más ingenieros de Rust en Europa ahora mismo?",
        "Compara los empleos remotos de ingeniería en Stripe, Cloudflare y Datadog: ¿cuántos hay abiertos y qué países aceptan?",
      ],
      medicine: [
        "Oberarzt Kardiologie in Bayern: ¿qué hay abierto y qué hospitales están contratando?",
        "Empleos de anestesiólogo consultant en el Reino Unido que indiquen el salario. Ordénalos por sueldo y dame los enlaces para postularme.",
        "¿En qué lugares de Europa hay más empleos para residentes de psiquiatría y cómo ha cambiado eso en el último mes?",
      ],
    },
    tools: {
      heading: "Herramientas que recibe el asistente",
      tool: "Herramienta",
      does: "Qué hace",
      search_jobs: "Busca empleos abiertos por palabras del título, empresa, empleador, país, ciudad, remoto, tecnología, área, tipo de empleo, especialidad médica, nivel profesional, estado federado alemán y hace cuánto los vio Workog por primera vez. Un filtro admite varios valores (berlin, munich). La consulta de texto entiende «or», otras grafías (frontend, front-end) y nombres en otros idiomas (Kardiologe), y cuando ningún empleo lo cumple todo, devuelve los más parecidos. Devuelve hasta 50 por llamada, cada uno con su enlace de Workog.",
      get_job: "Lee una oferta completa: descripción, empleador, tipo de empleo, salario cuando se indica, fechas y el enlace para postularte en el sitio del empleador o del portal de empleo. Avisa cuando el empleo se ha cerrado.",
      count_jobs: "Cuenta los empleos que coinciden, desglosados por empresa, ciudad, país, tecnología, especialidad, nivel y más. También enumera los valores que admite un filtro.",
      market_summary: "Las cifras principales de hoy con su variación en 30 días, cada una enlazada a su página de Workog para poder citarla.",
      note: "Las cuatro solo leen. El servidor no puede postularte a empleos, registrarte en nada ni contactar con empleadores.",
    },
    how: {
      heading: "Cómo funciona",
      // HTML, one list item each
      items: (v: { repo: string }) => [
        `<strong>Los mismos datos que el sitio.</strong> Workog descarga empleos una vez al día de las webs de empleo de las propias empresas, portales de empleo tecnológico, servicios públicos de empleo (Bundesagentur für Arbeit, NHS Jobs, Arbetsförmedlingen, job-room.ch, EURES) y grupos hospitalarios. El servidor busca entre los empleos abiertos de esa ejecución, así que un empleo puede haberse cerrado desde entonces; <code>get_job</code> avisa cuando es así.`,
        `<strong>Postúlate en el sitio del empleador.</strong> Workog no recibe candidaturas. Cada oferta enlaza a la original, y es allí donde te postulas.`,
        `<strong>Cifras que puedes citar.</strong> Los recuentos son los empleos abiertos en la última ejecución diaria de Workog, y <code>market_summary</code> da cada cifra con su fecha y su página.`,
        `<strong>Pregunta en cualquier idioma; las ofertas, tal como se escribieron.</strong> Pregunta en tu idioma. Las ofertas médicas suelen estar en alemán, francés o sueco, y el asistente puede resumírtelas.`,
        `<strong>Privado por diseño.</strong> Sin inicio de sesión y sin clave. El servidor lee los archivos públicos de empleos de Workog y no guarda lo que buscas. A tu chat se le siguen aplicando las condiciones de privacidad de tu app de asistente.`,
        `<strong>Código abierto.</strong> El servidor está en <a href="${v.repo}">plugins/workog</a>, en GitHub.`,
      ],
    },
    noMcp: {
      heading: "Sin MCP",
      text: "Para asistentes que navegan por la web o para tus propios scripts:",
      llms: "un mapa del sitio en Markdown para modelos de lenguaje.",
      llmsFull: "las cifras principales de hoy en texto plano.",
      api: "todos los empleos abiertos en JSON, una fila ligera por empleo (título, empleador, lugares, etiquetas, fechas), actualizado con cada ejecución diaria.",
    },
  },

  openSource: {
    // HTML
    lede: (v: { jobs: string; repo: string; license: string }) =>
      `Todo lo que hace funcionar Workog es público: el código que descarga ${v.jobs} empleos abiertos cada mañana, las reglas que deciden cuándo un empleo se ha cerrado, el sitio, los informes y el servidor MCP. También lo son los datos, que se guardan en el repositorio después de cada ejecución diaria. Está todo en <a href="${v.repo}">github.com/myorb/workog</a> bajo la <a href="${v.license}">licencia MIT</a>.`,
    openOnGithub: "Abrir en GitHub",
    why: {
      heading: "Por qué es abierto",
      text: [
        "Un sitio de empleo hace afirmaciones: este empleo sigue abierto, esta empresa tiene 400 vacantes, los empleos de cardiología han subido un 15% este mes. Con el código y los datos a la vista, cualquiera puede comprobar cómo se cuenta cada una de esas cifras, encontrar el día en que un empleo apareció por primera vez o ver por qué una fuente se quedó con los datos del día anterior. Si un recuento parece incorrecto, la razón está en el repositorio.",
        "También hace que sea fácil construir sobre Workog. El índice de empleos, las instantáneas diarias y el servidor MCP están ahí para reutilizarlos, y añadir una empresa es un cambio de una línea.",
      ],
    },
    parts: {
      heading: "Qué hay en el repositorio",
      path: "Ruta",
      what: "Qué es",
      fetchers: "Un módulo por fuente. Plataformas de empleo (Greenhouse, Ashby, Lever, SmartRecruiters, Workday, Eightfold), los sitios propios de las grandes empresas (Amazon, Apple, Google), portales de empleo (Arbeitnow, We Work Remotely, Working Nomads), servicios públicos de empleo (Bundesagentur für Arbeit, NHS Jobs, EURES, Arbetsförmedlingen, job-room.ch) y grupos hospitalarios.",
      fetch: "El proceso diario: descargar, normalizar, validar, fusionar con el día anterior y escribir.",
      data: "Los datos en sí, guardados en el repositorio cada día: empleos abiertos por fuente, empleos cerrados en un archivo permanente y una instantánea de los recuentos al final de cada día.",
      src: "El sitio en Astro: una página prerrenderizada por empleo y las páginas de navegación, en inglés, ucraniano, español, alemán y francés.",
      jobIndex: "El índice de empleos abiertos en /api/v1: cada empleo abierto como una fila JSON ligera.",
      plugin: "El servidor MCP y el plugin de Claude Code que permiten a un asistente de IA buscar en Workog.",
      // HTML
      note: (v: { companies: string; file: string }) =>
        `La sección tecnológica lee directamente las webs de empleo y los portales de ${v.companies} empresas. Cada fuente se configura en <a href="${v.file}"><code>data/companies.json</code></a>.`,
    },
    day: {
      heading: "Cómo transcurre un día",
      steps: [
        { time: "05:00 UTC", text: "Arranca un flujo de trabajo de GitHub Actions que descarga todas las fuentes, de doce en doce, empezando por las más grandes." },
        { time: "Comprobaciones", text: "Una fuente que falla, no devuelve nada, cae por debajo de la mitad de los empleos del día anterior o tiene más de una quinta parte de sus empleos sin superar la validación conserva el archivo del día anterior, y se envía una alerta." },
        { time: "Fusión", text: "Se añaden los empleos nuevos. Un empleo solo se cierra cuando dos ejecuciones correctas seguidas no lo han encontrado, para que un portal que omite empleos al azar no los cierre por error." },
        { time: "Commit", text: "Los archivos modificados de data/ se guardan en main. Si no ha cambiado nada, la ejecución termina aquí." },
        { time: "Despliegue", text: "DigitalOcean App Platform ejecuta las pruebas, genera el sitio estático y lo despliega. Si falla una prueba, se sigue sirviendo la versión anterior." },
        { time: "Ping", text: "Cuando la nueva versión está en línea, las URL de los empleos que han cambiado se envían a IndexNow y a la Indexing API de Google." },
      ],
      after: "Un empleo cerrado conserva su página durante 14 días, marcada como cerrada, y después pasa al archivo, donde se queda. Si se reabre, recupera su página anterior y la fecha en que se vio por primera vez. Las instantáneas diarias nunca se borran, así que el informe de un mes terminado muestra siempre las mismas cifras.",
    },
    run: {
      heading: "Ejecútalo tú mismo",
      // HTML
      text: (v: { bun: string }) =>
        `Necesitas <a href="${v.bun}">Bun</a>. El proyecto usa TypeScript, Astro y zod, con GitHub Actions para la ejecución diaria y DigitalOcean App Platform para el alojamiento.`,
      // the comments after each shell command
      comments: {
        fetch: "descarga algunas empresas (o todas, sin nombres)",
        build: "prerrenderiza el sitio en dist/",
        preview: "lo sirve en localhost:4321",
        test: "pruebas unitarias del proceso",
      },
      // HTML
      readme: (v: { readme: string }) =>
        `El <a href="${v.readme}">README</a> explica el resto: el flujo de trabajo diario, la estructura de archivos, cómo se descargan las grandes empresas y cómo está construido el servidor MCP.`,
    },
    contribute: {
      heading: "Contribuye",
      // HTML, each followed on the page by nothing but the first, which is followed by a code sample
      company: `<strong>Añade una empresa.</strong> Si contrata a través de Greenhouse, Ashby, Lever, SmartRecruiters, Workday o Eightfold, es una sola entrada en <code>data/companies.json</code>:`,
      source: `<strong>Añade una fuente.</strong> Una nueva plataforma de empleo, portal de empleo o servicio público de empleo es un módulo en <code>scripts/fetchers/</code> que devuelve empleos en el esquema común.`,
      language: (v: { messages: string }) =>
        `<strong>Mejora un idioma.</strong> El texto de la interfaz de cada idioma es un solo archivo en <a href="${v.messages}"><code>src/lib/messages/</code></a>.`,
      problem: (v: { issues: string }) =>
        `<strong>Informa de un problema.</strong> Un recuento incorrecto, un empleo que no se cierra, un empleador que falta: <a href="${v.issues}">abre una incidencia</a>.`,
    },
    // HTML
    next: (v: { ai: string }) => `¿Quieres buscar en Workog desde Claude, ChatGPT o Cursor? Lee <a href="${v.ai}">Conecta tu asistente de IA a Workog</a>.`,
  },

  // /info/job-market-by-country. Percent changes arrive signed and with their sign: "+12%", "−3%"
  market: {
    figures: (from: string, to: string) => `cifras del ${from} al ${to}`,
    lede: (v: { end: string; base: string; techChange: string; techOpen: string; medChange: string; medOpen: string }) =>
      `Workog cuenta todos los empleos abiertos que lista al final de cada día. Al comparar el ${v.end} con el ${v.base}, los empleos tecnológicos abiertos subieron a ${v.techOpen} (${v.techChange}) y los empleos abiertos para médicos subieron a ${v.medOpen} (${v.medChange}). La mayor parte del crecimiento tecnológico vino de los portales de empleo que lee Workog y no de las webs de empleo de las propias empresas, y fue más fuerte en Europa.`,
    kpis: {
      techJobs: "empleos tecnológicos abiertos",
      inUs: "de ellos en Estados Unidos",
      usJobs: (change: string) => `${change} empleos en EE. UU.`,
      europe: "empleos tecnológicos en Europa",
      doctors: "empleos abiertos para médicos",
      inDays: (change: string, days: number) => `${change} en ${days} días`,
    },
    countries: {
      heading: "Empleos tecnológicos por país",
      text: (v: { usShare: number; europeFrom: number; europeTo: number }) =>
        `Estados Unidos concentra el ${v.usShare}% de los empleos tecnológicos que lista Workog, porque la mayoría de las empresas que lee son estadounidenses y publican allí la mayor parte de sus puestos. La cuota de Europa pasó del ${v.europeFrom}% al ${v.europeTo}%.`,
      note: (end: string, base: string) => `Empleos tecnológicos abiertos el ${end} y variación desde el ${base}. Un empleo publicado en varios países cuenta una vez en cada uno.`,
      // shown in place of a change for a row with no earlier count
      new: "nuevo",
      grew: "Mayor crecimiento",
      grewNote: "Países con al menos 200 empleos al inicio",
      shrank: "Mayor caída",
      shrankNote: "Mismo umbral",
    },
    boards: {
      heading: "Portales de empleo frente a webs de empleo de las empresas",
      // HTML. `boards` is a list of linked board names, each with its change
      text: (v: { growth: string; boardGrowth: string; boardShare: number; boards: string; directChange: string; directFrom: string; directTo: string }) =>
        `Workog lee dos tipos de fuente: las webs de empleo de las propias empresas y los portales de empleo que publican ofertas de muchos empleadores. De los ${v.growth} empleos tecnológicos adicionales, ${v.boardGrowth} (${v.boardShare}%) vinieron de los portales: ${v.boards}. Los empleos en las webs de empleo de las propias empresas crecieron de ${v.directFrom} a ${v.directTo} (${v.directChange}).`,
      remote: (v: { from: string; to: string; change: string; share: number }) =>
        `Arbeitnow publica sobre todo empleos en Alemania y We Work Remotely solo empleos remotos, lo que explica en buena medida por qué Alemania y el recuento de empleos remotos crecieron más rápido que el resto. Los empleos remotos pasaron de ${v.from} a ${v.to} (${v.change}), el ${v.share}% de todos los empleos tecnológicos abiertos. Parte del crecimiento de un portal se debe a que el portal cubre una parte mayor del mercado, no a que los empleadores contraten más.`,
      adding: "Empresas que más empleos añaden",
      cutting: "Empresas que más recortan",
    },
    technologies: {
      heading: "Tecnologías",
      // HTML. `fastest` is a list of linked technology names, each with its change
      text: (v: { first: string; firstCount: string; second: string; third: string; fastest: string }) =>
        `${v.first} es la tecnología que aparece en más ofertas (${v.firstCount}), seguida de ${v.second} y ${v.third}. Entre las tecnologías con al menos 500 ofertas, el mayor crecimiento fue el de ${v.fastest}.`,
    },
    doctors: {
      heading: "Empleos para médicos por país",
      text: (v: { first: string; firstCount: string; second: string; secondCount: string }) =>
        `La sección de médicos se nutre de los servicios públicos de empleo y los grupos hospitalarios de Europa, así que su mapa no se parece en nada al tecnológico. ${v.first} va en cabeza con ${v.firstCount} empleos abiertos, seguido de ${v.second} con ${v.secondCount}.`,
      note: (end: string, base: string) => `Empleos abiertos para médicos el ${end} y variación desde el ${base}.`,
      // HTML. `top` is a specialty name; `fastest` is a list of linked specialty names, each with its change
      specialties: (v: { top: string; topCount: string; fastest: string }) =>
        `Por especialidad, la que tiene más vacantes es ${v.top} (${v.topCount}). Entre las especialidades con al menos 300 empleos, el mayor crecimiento fue el de ${v.fastest}.`,
    },
    how: {
      heading: "Cómo leer estas cifras",
      // HTML, one list item each
      items: (v: { sources: string; boards: number; start: string; openSource: string }) => [
        `<strong>Empleos abiertos, no contrataciones.</strong> Un recuento es el número de ofertas que estaban abiertas al final de un día. Una empresa puede cubrir un puesto y dejar la oferta publicada, o contratar sin publicar nada.`,
        `<strong>Solo las fuentes que lee Workog.</strong> ${v.sources} fuentes tecnológicas, en su mayoría grandes empresas con sede en EE. UU. más ${v.boards} portales de empleo, y los servicios públicos de empleo de Europa para los médicos. Los países donde esas fuentes publican poco parecen más pequeños que su mercado real.`,
        `<strong>Comparaciones homogéneas.</strong> Las variaciones nunca se comparan a través de un día en que Workog añadió o perdió fuentes, y por eso este artículo empieza el ${v.start}.`,
        `<strong>Compruébalas tú mismo.</strong> Las instantáneas diarias que hay detrás de cada cifra están en el <a href="${v.openSource}">repositorio de código abierto</a>, en <code>data/history</code>.`,
      ],
    },
    more: {
      heading: "Sigue las cifras",
      // HTML, one list item each
      items: (v: { analytics: string; techReport: string; medReport: string; locations: string; medLocations: string; ai: string }) => [
        `<a href="${v.analytics}">Analítica tech</a>: tendencias diarias por empresa, tecnología y país`,
        `<a href="${v.techReport}">Informe de empleo tecnológico</a> e <a href="${v.medReport}">informe del mercado laboral médico</a> de este mes, actualizados a diario`,
        `<a href="${v.locations}">Empleos tecnológicos por ubicación</a> y <a href="${v.medLocations}">empleos para médicos por ubicación</a>`,
        `O pregúntale a tu asistente, después de <a href="${v.ai}">conectarlo a Workog</a>: «¿Cómo ha cambiado este mes el número de empleos tecnológicos en Alemania?»`,
      ],
    },
  },

  privacy: {
    title: "Política de privacidad",
    description: "Qué recopilan el sitio web y el servidor MCP de Workog, por qué, quién más lo recibe, cuánto tiempo se conserva y qué puedes hacer al respecto.",
    // HTML
    lede: `Workog lista empleos abiertos. No necesitas una cuenta para usarlo, y nunca te pide tu nombre, tu correo electrónico, tu CV ni ningún otro dato personal. Esta política cubre el sitio web workog.com y el servidor MCP de Workog en <code>https://workog.com/mcp</code>, que los asistentes de IA como ChatGPT y Claude usan para buscar en Workog.`,
    short: {
      heading: "En resumen",
      // HTML, one list item each
      items: [
        `<strong>El servidor MCP no conserva lo que buscas.</strong> Responde a cada solicitud y la olvida. No instala cookies ni tiene cuentas.`,
        `<strong>El sitio web usa Google Analytics solo si lo aceptas</strong> en el aviso de cookies. Cuenta las visitas y muestra qué páginas se usan.`,
        `<strong>Workog no vende datos</strong> ni los usa para perfiles publicitarios.`,
        `<strong>Te postulas en el sitio del empleador</strong>, no en Workog, así que Workog nunca recibe una candidatura.`,
      ],
    },
    mcp: {
      heading: "El servidor MCP (ChatGPT, Claude y otros asistentes de IA)",
      text: "Cuando le pides empleos a tu asistente, este envía a Workog una solicitud de herramienta: por ejemplo, una búsqueda de «ingeniero backend sénior» en Berlín o el identificador de un empleo que quiere leer. Workog usa esa solicitud únicamente para encontrar los empleos que coinciden y devolverlos.",
      // HTML, one list item each
      items: [
        `<strong>Qué recibe Workog:</strong> los términos de búsqueda y los filtros que el asistente decide enviar (puesto, lugar, tecnología, especialidad, empresa, etc.), además de los datos técnicos que lleva cualquier solicitud web, como una dirección IP y la hora. Workog no recibe tu chat, tu nombre ni tu cuenta del asistente.`,
        `<strong>Qué conserva Workog:</strong> nada de la búsqueda. Las solicitudes se procesan en memoria y no se escriben en una base de datos ni en un registro de búsquedas. Si una solicitud falla, se registra un mensaje de error técnico para poder corregir el fallo.`,
        `<strong>Sin inicio de sesión, sin cookies, sin rastreo.</strong> El servidor no te identifica, no vincula tus solicitudes entre sí ni elabora un perfil.`,
      ],
      // HTML
      after: (v: { openai: string; anthropic: string }) =>
        `Tu app de asistente gestiona tu conversación conforme a su propia política de privacidad, por ejemplo la de <a href="${v.openai}">OpenAI</a> o la de <a href="${v.anthropic}">Anthropic</a>. Por favor, no incluyas datos personales como información de salud o números de identificación en una búsqueda de empleo: Workog no los necesita.`,
    },
    website: {
      heading: "El sitio web",
      // HTML, one list item each
      items: (v: { google: string; cookies: string }) => [
        `<strong>Google Analytics, solo con tu consentimiento.</strong> El aviso de cookies pregunta antes de que se cargue nada. Si aceptas, Google Analytics instala cookies y envía a Google las páginas que ves, tu navegador y tipo de dispositivo, la página desde la que llegaste, tu ubicación aproximada y, con ella, tu dirección IP. Workog lo usa para ver qué páginas usa la gente y de dónde vienen las visitas. Google lo trata conforme a la <a href="${v.google}">política de privacidad de Google</a>.`,
        `<strong>Tu elección.</strong> Tu navegador guarda tu respuesta como <code>analytics-consent</code> en el almacenamiento local para que el aviso no vuelva a aparecer. Nunca sale de tu dispositivo. Si rechazas, Google Analytics no se carga en absoluto.`,
        `<strong>Ajustes.</strong> Una cookie <code>list-sort</code> recuerda si ordenas las listas por más empleos o A–Z. Solo contiene esa elección. Todas las cookies y todos los ajustes almacenados se enumeran en la página de <a href="${v.cookies}">consentimiento de cookies</a>.`,
        `<strong>Enlaces externos.</strong> Las páginas de empleos enlazan a la oferta original del empleador o del portal de empleo, y algunas páginas muestran un anuncio de cvsha.com o taskek.com identificado como tal. No se envía nada a esos sitios a menos que hagas clic; cuando lo haces, se aplican sus propias políticas de privacidad. El enlace del anuncio lleva etiquetas de campaña que indican desde qué espacio de Workog llegaste, no quién eres.`,
      ],
    },
    postings: {
      heading: "Ofertas de empleo",
      // HTML
      text: (v: { email: string; issues: string }) =>
        `Workog vuelve a publicar ofertas de empleo que han publicado los empleadores y los servicios públicos de empleo, con un enlace a la original. Una oferta puede nombrar a un reclutador o a una persona de contacto para la contratación porque el empleador lo puso ahí. Si apareces nombrado en una oferta y quieres que se retire de Workog, escribe a <a href="mailto:${v.email}">${v.email}</a> o <a href="${v.issues}">abre una incidencia</a> con el enlace del empleo y se retirará.`,
    },
    recipients: {
      heading: "Quién más recibe datos",
      who: "Quién",
      whatFor: "Para qué",
      digitalOcean: "Aloja el sitio web y el servidor MCP, por lo que gestiona todas las solicitudes, incluidas las direcciones IP, para prestar y proteger el servicio.",
      google: "Google Analytics en el sitio web, como se describe más arriba.",
      after: "Workog no vende ni alquila datos personales, y solo los comparte más allá de las empresas anteriores cuando la ley lo exige.",
    },
    retention: {
      heading: "Cuánto tiempo se conservan los datos",
      // HTML, one list item each
      items: [
        `<strong>Búsquedas por MCP:</strong> no se conservan. Cada solicitud desaparece en cuanto se ha respondido.`,
        `<strong>Registros de errores y registros de solicitudes del alojamiento:</strong> se conservan solo durante el periodo de retención de registros de DigitalOcean y después se eliminan automáticamente.`,
        `<strong>Google Analytics:</strong> como máximo 14 meses, el plazo más largo que permite Google Analytics; los informes solo muestran totales.`,
      ],
    },
    choices: {
      heading: "Tus opciones",
      // HTML, one list item each. "Cookie settings" is the footer button's label (cookieSettings in ../en.ts)
      items: (v: { email: string; issues: string }) => [
        `El servidor MCP funciona sin ningún dato personal. Puedes desconectarlo de tu asistente en cualquier momento en la configuración de esa app.`,
        `Google Analytics solo se ejecuta si lo aceptas. Puedes cambiar tu respuesta en cualquier momento con <strong>Configuración de cookies</strong>, al pie de cada página; al retirar el consentimiento deja de cargarse. Workog funciona igual sin él.`,
        `Puedes preguntar qué datos tiene Workog sobre ti, o pedir que se corrijan o se eliminen, escribiendo a <a href="mailto:${v.email}">${v.email}</a> o <a href="${v.issues}">abriendo una incidencia</a>. Si estás en la UE o en el Reino Unido, también tienes derecho a presentar una reclamación ante tu autoridad de protección de datos.`,
      ],
    },
    changes: {
      heading: "Cambios",
      // HTML
      text: (v: { history: string }) =>
        `Si esta política cambia, la nueva versión se publica aquí con una nueva fecha. El historial de todos los cambios es público en el <a href="${v.history}">repositorio</a>.`,
    },
    contact: {
      heading: "Contacto",
      // HTML
      text: (v: { email: string; issues: string }) =>
        `Preguntas sobre esta política o sobre tus datos: <a href="mailto:${v.email}">${v.email}</a> o <a href="${v.issues}">github.com/myorb/workog/issues</a>.`,
    },
    // HTML
    next: (v: { terms: string; cookies: string; ai: string }) =>
      `Consulta también los <a href="${v.terms}">términos de uso</a>, la página de <a href="${v.cookies}">consentimiento de cookies</a> y <a href="${v.ai}">cómo conectar tu asistente de IA a Workog</a>.`,
  },

  terms: {
    title: "Términos de uso",
    description: "Los términos para usar el sitio web, los datos de empleos, la API y el servidor MCP de Workog.",
    // HTML
    lede: `Estos términos cubren workog.com, su índice de empleos en <code>/api/v1</code> y el servidor MCP de Workog en <code>https://workog.com/mcp</code>. Al usar cualquiera de ellos aceptas estos términos.`,
    what: {
      heading: "Qué es Workog",
      text: "Workog es una lista gratuita y de solo lectura de empleos abiertos, recopilados una vez al día de las webs de empleo de las empresas, portales de empleo y servicios públicos de empleo. No recibe candidaturas, no te registra en nada ni contacta con empleadores. Te postulas en el sitio del empleador o del portal de empleo, conforme a sus términos.",
    },
    information: {
      heading: "La información sobre los empleos",
      items: [
        "Las ofertas son el texto de los propios empleadores, mostrado tal como se publicó. Workog no las verifica y no puede garantizar que sean exactas, estén completas o sigan abiertas: un empleo puede cerrarse entre dos ejecuciones diarias.",
        "Los recuentos y los informes describen los empleos que Workog encontró en una ejecución determinada, no todo el mercado laboral.",
        "Nada de lo que hay en Workog constituye asesoramiento profesional, jurídico ni financiero. Comprueba la oferta original antes de postularte.",
      ],
    },
    api: {
      heading: "Uso de la API y del servidor MCP",
      // HTML, one list item each
      items: (v: { license: string }) => [
        `Úsalos a un ritmo razonable. No intentes sobrecargar, romper ni eludir el servicio, y no lo uses para enviar spam ni para nada ilícito.`,
        `El servicio puede cambiar, ralentizarse o interrumpirse sin previo aviso, y se puede bloquear el acceso a quien abuse de él.`,
        `El <a href="${v.license}">código y los datos</a> son abiertos bajo la licencia MIT. Las ofertas de empleo siguen siendo obra de los empleadores que las publicaron.`,
      ],
    },
    warranty: {
      heading: "Sin garantía",
      text: "Workog se ofrece «tal cual», sin garantías de ningún tipo. En la medida en que la ley lo permita, Workog no es responsable de ninguna pérdida derivada de usarlo o de confiar en su información, incluido un empleo que resulte estar cerrado, haber cambiado o no ser lo que parecía.",
    },
    privacy: {
      heading: "Privacidad",
      // HTML
      text: (v: { privacy: string }) => `Cómo trata Workog los datos se explica en la <a href="${v.privacy}">política de privacidad</a>.`,
    },
    changes: {
      heading: "Cambios y contacto",
      // HTML
      text: (v: { email: string; issues: string }) =>
        `Las nuevas versiones de estos términos se publican aquí con una nueva fecha. Preguntas o problemas: <a href="mailto:${v.email}">${v.email}</a> o <a href="${v.issues}">github.com/myorb/workog/issues</a>.`,
    },
  },

  cookies: {
    // the page's title is cookieLink in ../en.ts ("Cookie consent")
    description: "Qué cookies y qué almacenamiento del navegador usa Workog, para qué sirve cada uno, cuánto dura y cómo cambiar tu elección.",
    lede: "Workog funciona sin cookies. Guarda un par de pequeños ajustes en tu navegador para que el sitio recuerde tus elecciones, y usa cookies de Google Analytics solo si las permites en el aviso de cookies.",
    choice: {
      heading: "Tu elección",
      // HTML. "Accept", "Decline" and "Cookie settings" are the buttons' labels (cookieOk, cookieNo, cookieSettings in ../en.ts)
      accept: `<strong>Aceptar</strong> carga Google Analytics, que instala las cookies enumeradas en «Analítica» más abajo.`,
      decline: `<strong>Rechazar</strong> mantiene Google Analytics desactivado. No se envía nada a Google y el sitio funciona igual.`,
      // HTML. `open` is a button that opens the cookie settings, labelled with `openSettings`
      change: (v: { open: string }) =>
        `Puedes cambiar tu respuesta en cualquier momento: ${v.open}, o usa <strong>Configuración de cookies</strong>, al pie de cada página.`,
      openSettings: "abre la configuración de cookies",
    },
    table: { name: "Nombre", type: "Tipo", setBy: "Quién la instala", whatFor: "Para qué sirve", lasts: "Duración" },
    necessary: {
      heading: "Necesarias: siempre activas",
      text: "Solo recuerdan los ajustes que has elegido. Nunca salen de tu dispositivo salvo como parte de las solicitudes normales a workog.com, y no te identifican.",
      localStorage: "Almacenamiento local",
      cookie: "Cookie",
      consent: "Tu respuesta al aviso de cookies, para que no vuelva a preguntar.",
      consentLasts: "Hasta que lo borres",
      sort: "Si las listas se ordenan por más empleos (∑) o A–Z, para que todas las páginas usen tu elección.",
      sortLasts: "1 año",
    },
    analytics: {
      heading: "Analítica: solo si aceptas",
      // HTML
      text: (v: { privacy: string; cookies: string }) =>
        `Google Analytics cuenta las visitas y muestra qué páginas se usan y de dónde vienen los visitantes. Workog solo consulta totales. Google trata los datos conforme a la <a href="${v.privacy}">política de privacidad de Google</a>; consulta también <a href="${v.cookies}">cómo usa Google las cookies</a>.`,
      ga: "Distingue las visitas hechas desde un mismo navegador.",
      gaId: "Lleva el seguimiento de la visita en curso.",
      lasts: "2 años",
      after: "Si rechazas, o más adelante retiras el consentimiento, Google Analytics no se carga y no instala estas cookies. Las cookies que instaló antes de que lo retiraras permanecen en tu navegador hasta que caducan o hasta que las eliminas en la configuración del navegador.",
    },
    ads: {
      heading: "Sin cookies publicitarias",
      text: "Workog no usa cookies publicitarias ni de redes sociales. Algunas páginas muestran un anuncio de cvsha.com o taskek.com identificado como tal; es un enlace simple, y no se envía nada a esos sitios a menos que hagas clic en él.",
    },
    changes: {
      heading: "Cambios y contacto",
      // HTML
      text: (v: { history: string; email: string; issues: string }) =>
        `Si las cookies que usa Workog cambian, esta página se actualiza con una nueva fecha; todos los cambios son públicos en el <a href="${v.history}">repositorio</a>. Preguntas: <a href="mailto:${v.email}">${v.email}</a> o <a href="${v.issues}">github.com/myorb/workog/issues</a>.`,
    },
    // HTML
    next: (v: { privacy: string; terms: string }) =>
      `Consulta también la <a href="${v.privacy}">política de privacidad</a> y los <a href="${v.terms}">términos de uso</a>.`,
  },
} satisfies InfoMessages;
