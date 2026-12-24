/**
 * The text of the pages under /info, one catalog per language like ../en.ts.
 *
 * Strings marked "HTML" are put on the page as markup: they may hold <strong>, <code> and <a>,
 * and the page escapes every value it passes in. All other strings are plain text.
 * Numbers and dates arrive already formatted for the language.
 */

export const en = {
  // shared by every info page
  common: {
    copy: "Copy",
    copied: "Copied",
    selectAndCopy: "Select and copy",
    onThisPage: "On this page",
    // footer links (src/layouts/Base.astro)
    footer: { ai: "Use with AI", privacy: "Privacy", terms: "Terms", cookies: "Cookies" },
  },

  // the cards on /info and each article's title, description and byline tag (src/lib/articles.ts)
  articles: {
    market: {
      title: "The job market by country: what a month of Workog data shows",
      summary: "Where the open tech jobs and jobs for doctors are, which countries, technologies and specialties grew from November to December 2026, and how much of the growth came from job boards.",
      tag: "Analytics",
    },
    openSource: {
      title: "Workog is open source",
      summary: "Every fetcher, every count and every page on Workog is on GitHub under the MIT license, along with the daily job data. Here's what's in the repository and how to run it.",
      tag: "Open source",
    },
    ai: {
      title: "Connect your AI assistant to Workog",
      summary: "Add Workog's MCP server to Claude, ChatGPT, Cursor or any MCP app, then ask it for jobs in plain words. Free, no account, no key.",
      tag: "AI & MCP",
    },
  },

  index: {
    title: "Info",
    description: "Guides and news from Workog: how to search jobs with your AI assistant, where the data comes from, and what's new.",
    lede: "Guides and news from Workog.",
    readMore: "Read more →",
  },

  ai: {
    title: "Use Workog with AI",
    description: (techJobs: string, medicalJobs: string) =>
      `Connect Claude, ChatGPT, Cursor or any MCP app to Workog and ask it for jobs: ${techJobs} tech jobs and ${medicalJobs} jobs for doctors, updated daily. Free, no account.`,
    // HTML. `asOf` is the time of the last daily run, when there is one
    lede: (v: { techJobs: string; companies: string; medicalJobs: string; asOf?: string; mcpDocs: string }) =>
      `Ask your AI assistant for jobs and it searches Workog for you: ${v.techJobs} open tech jobs at ${v.companies} companies and ${v.medicalJobs} open jobs for doctors across Europe${v.asOf ? `, as of ${v.asOf}` : ""}. It works through Workog's <a href="${v.mcpDocs}">MCP server</a>, which any app that speaks the Model Context Protocol can connect to. It's free, with no account and no key.`,
    serverUrl: "Server URL",
    jump: { connect: "Connect", ask: "What to ask", tools: "Tools", how: "How it works", noMcp: "Without MCP" },
    connect: {
      heading: "Connect your app",
      // menu names are the apps' own; keep them as the app shows them
      claude: {
        name: "Claude (web, desktop, mobile)",
        steps: [
          "Open Settings → Connectors and choose Add custom connector.",
          "Name it Workog and paste the server URL below. Leave the OAuth fields empty.",
          "In a chat, turn Workog on from the tools menu and ask for jobs.",
        ],
      },
      claudeCode: {
        name: "Claude Code",
        steps: ["Install the plugin. It brings the server and a find-jobs skill, and runs on your machine."],
        alt: "Or add only the server, by URL:",
      },
      chatgpt: {
        name: "ChatGPT",
        steps: [
          "Turn on developer mode in Settings → Apps & Connectors → Advanced settings.",
          "Create a connector with the server URL below and no authentication.",
          "Pick Workog from the tools in a new chat.",
        ],
      },
      cursor: {
        name: "Cursor, VS Code, Windsurf and other MCP apps",
        steps: ["Add Workog to the app's MCP configuration (for Cursor, ~/.cursor/mcp.json). Apps that only start local servers can run it from the repository with Node 20 or newer."],
        alt: "Local server instead of the URL (after cloning github.com/myorb/workog):",
      },
      note: "Menu names change between app versions; if one has moved, look for \"connectors\", \"MCP servers\" or \"tools\" in the app's settings.",
    },
    ask: {
      heading: "What to ask",
      text: "Talk to it the way you'd brief a recruiter: the role, the level, where (or remote), and what matters most. The assistant picks the filters, reads the promising postings and comes back with a short list and apply links.",
      // example requests, three for tech and three for medicine
      tech: [
        "Find senior TypeScript or Node.js roles in Berlin or remote in Germany, posted this week. Read the best five and tell me which fit a principal engineer.",
        "Which companies are hiring the most Rust engineers in Europe right now?",
        "Compare remote engineering jobs at Stripe, Cloudflare and Datadog: how many are open, and which countries do they accept?",
      ],
      medicine: [
        "Oberarzt Kardiologie in Bayern: what's open, and which hospitals are hiring?",
        "Consultant anaesthetist jobs in the UK with a stated salary. Sort by pay and give me the apply links.",
        "Where in Europe are there the most jobs for residents in psychiatry, and how has that changed in the last month?",
      ],
    },
    tools: {
      heading: "Tools the assistant gets",
      tool: "Tool",
      does: "What it does",
      search_jobs: "Finds open jobs by words in the title, company, employer, country, city, remote, technology, job function, employment type, medical specialty, career level, German state and how recently Workog first saw them. A filter takes several values (berlin, munich). The text query understands “or”, other spellings (frontend, front-end) and names in other languages (Kardiologe), and when no job fits all of it, the closest ones come back. Returns up to 50 per call, with each job's Workog link.",
      get_job: "Reads one posting in full: description, employer, employment type, salary when stated, dates and the link to apply on the employer's or job board's site. Says so when the job has closed.",
      count_jobs: "Counts the jobs that match, broken down by company, city, country, technology, specialty, level and more. Also lists the values a filter accepts.",
      market_summary: "Today's headline numbers with 30-day changes, each linked to its Workog page for citing.",
      note: "All four only read. The server can't apply for jobs, sign you up for anything or contact employers.",
    },
    how: {
      heading: "How it works",
      // HTML, one list item each
      items: (v: { repo: string }) => [
        `<strong>The same data as the site.</strong> Workog fetches jobs once a day from companies' own careers sites, tech job boards, public job services (Bundesagentur für Arbeit, NHS Jobs, Arbetsförmedlingen, job-room.ch, EURES) and hospital groups. The server searches that run's open jobs, so a job can have closed since; <code>get_job</code> says when it has.`,
        `<strong>Apply on the employer's site.</strong> Workog doesn't take applications. Every posting links to the original, and that's where you apply.`,
        `<strong>Numbers you can cite.</strong> Counts are open jobs at Workog's last daily run, and <code>market_summary</code> gives each number with its date and page.`,
        `<strong>Any language in, postings as written.</strong> Ask in your language. Medical postings are often in German, French or Swedish, and the assistant can summarise them for you.`,
        `<strong>Private by design.</strong> No sign-in and no key. The server reads Workog's public job files and doesn't save what you search for. Your assistant app's own privacy terms still apply to your chat.`,
        `<strong>Open source.</strong> The server is in <a href="${v.repo}">plugins/workog</a> on GitHub.`,
      ],
    },
    noMcp: {
      heading: "Without MCP",
      text: "For assistants that browse the web, or for your own scripts:",
      llms: "a Markdown map of the site for language models.",
      llmsFull: "today's headline numbers in plain text.",
      api: "every open job as JSON, one slim row each (title, employer, places, tags, dates), updated with each daily run.",
    },
  },

  openSource: {
    // HTML
    lede: (v: { jobs: string; repo: string; license: string }) =>
      `Everything that runs Workog is public: the code that fetches ${v.jobs} open jobs every morning, the rules that decide when a job has closed, the site, the reports and the MCP server. So is the data, committed to the repository after every daily run. It's all at <a href="${v.repo}">github.com/myorb/workog</a> under the <a href="${v.license}">MIT license</a>.`,
    openOnGithub: "Open on GitHub",
    why: {
      heading: "Why it's open",
      text: [
        "A job site makes claims: this job is still open, this company has 400 openings, cardiology jobs are up 15% this month. With the code and the data in the open, anyone can check how each of those numbers is counted, find the day a job first appeared, or see why a source fell back. If a count looks wrong, the reason is in the repository.",
        "It also makes Workog easy to build on. The job index, the daily snapshots and the MCP server are there to reuse, and adding a company is a one-line change.",
      ],
    },
    parts: {
      heading: "What's in the repository",
      path: "Path",
      what: "What it is",
      fetchers: "One module per source. Careers platforms (Greenhouse, Ashby, Lever, SmartRecruiters, Workday, Eightfold), the big companies' own sites (Amazon, Apple, Google), job boards (Arbeitnow, We Work Remotely, Working Nomads), public job services (Bundesagentur für Arbeit, NHS Jobs, EURES, Arbetsförmedlingen, job-room.ch) and hospital groups.",
      fetch: "The daily pipeline: fetch, normalize, validate, merge with yesterday, write.",
      data: "The data itself, committed every day: open jobs per source, closed jobs in a permanent archive, and a snapshot of the counts at the end of each day.",
      src: "The Astro site: one pre-rendered page per job and the browse pages, in English, Ukrainian, Spanish, German and French.",
      jobIndex: "The open-job index under /api/v1: every open job as a slim JSON row.",
      plugin: "The MCP server and Claude Code plugin that let an AI assistant search Workog.",
      // HTML
      note: (v: { companies: string; file: string }) =>
        `The tech section reads ${v.companies} companies' careers sites and boards directly. Every source is configured in <a href="${v.file}"><code>data/companies.json</code></a>.`,
    },
    day: {
      heading: "How a day runs",
      steps: [
        { time: "05:00 UTC", text: "A GitHub Actions workflow starts and fetches every source, twelve at a time, the biggest first." },
        { time: "Checks", text: "A source that fails, returns nothing, drops below half of yesterday's jobs, or has more than a fifth of its jobs fail validation keeps yesterday's file, and an alert goes out." },
        { time: "Merge", text: "New jobs are added. A job closes only after two successful runs in a row have missed it, so a board that skips jobs at random doesn't close them by mistake." },
        { time: "Commit", text: "The changed files in data/ are committed to main. If nothing changed, the run stops here." },
        { time: "Deploy", text: "DigitalOcean App Platform runs the tests, builds the static site and deploys it. If a test fails, the previous version keeps serving." },
        { time: "Ping", text: "Once the new version is live, the changed job URLs go to IndexNow and Google's Indexing API." },
      ],
      after: "A closed job keeps its page for 14 days, marked closed, then moves to the archive, where it stays. If it reopens, it gets its old page and first-seen date back. Daily snapshots are never deleted, so a finished month's report shows the same numbers forever.",
    },
    run: {
      heading: "Run it yourself",
      // HTML
      text: (v: { bun: string }) =>
        `You need <a href="${v.bun}">Bun</a>. The stack is TypeScript, Astro and zod, with GitHub Actions for the daily run and DigitalOcean App Platform for hosting.`,
      // the comments after each shell command
      comments: {
        fetch: "fetch a few companies (or all, without names)",
        build: "pre-render the site into dist/",
        preview: "serve it on localhost:4321",
        test: "pipeline unit tests",
      },
      // HTML
      readme: (v: { readme: string }) =>
        `The <a href="${v.readme}">README</a> covers the rest: the daily workflow, the file layout, how big companies are fetched and how the MCP server is built.`,
    },
    contribute: {
      heading: "Contribute",
      // HTML, each followed on the page by nothing but the first, which is followed by a code sample
      company: `<strong>Add a company.</strong> If it hires through Greenhouse, Ashby, Lever, SmartRecruiters, Workday or Eightfold, it's one entry in <code>data/companies.json</code>:`,
      source: `<strong>Add a source.</strong> A new careers platform, job board or public job service is a module in <code>scripts/fetchers/</code> that returns jobs in the shared schema.`,
      language: (v: { messages: string }) =>
        `<strong>Improve a language.</strong> The interface text for each language is one file in <a href="${v.messages}"><code>src/lib/messages/</code></a>.`,
      problem: (v: { issues: string }) =>
        `<strong>Report a problem.</strong> A wrong count, a job that won't close, a missing employer: <a href="${v.issues}">open an issue</a>.`,
    },
    // HTML
    next: (v: { ai: string }) => `Want to search Workog from Claude, ChatGPT or Cursor? Read <a href="${v.ai}">Connect your AI assistant to Workog</a>.`,
  },

  // /info/job-market-by-country. Percent changes arrive signed and with their sign: "+12%", "−3%"
  market: {
    figures: (from: string, to: string) => `figures from ${from} to ${to}`,
    lede: (v: { end: string; base: string; techChange: string; techOpen: string; medChange: string; medOpen: string }) =>
      `Workog counts every open job it lists at the end of each day. Comparing ${v.end} with ${v.base}, open tech jobs rose ${v.techChange} to ${v.techOpen}, and open jobs for doctors rose ${v.medChange} to ${v.medOpen}. Most of the tech growth came from the job boards Workog reads rather than from companies' own careers sites, and it was strongest in Europe.`,
    kpis: {
      techJobs: "open tech jobs",
      inUs: "of them in the United States",
      usJobs: (change: string) => `${change} US jobs`,
      europe: "tech jobs in Europe",
      doctors: "open jobs for doctors",
      inDays: (change: string, days: number) => `${change} in ${days} days`,
    },
    countries: {
      heading: "Tech jobs by country",
      text: (v: { usShare: number; europeFrom: number; europeTo: number }) =>
        `The United States holds ${v.usShare}% of the tech jobs Workog lists, because most of the companies it reads are American and post most of their roles there. Europe's share went from ${v.europeFrom}% to ${v.europeTo}%.`,
      note: (end: string, base: string) => `Open tech jobs on ${end} and the change since ${base}. A job listed in several countries counts once in each.`,
      // shown in place of a change for a row with no earlier count
      new: "new",
      grew: "Grew fastest",
      grewNote: "Countries with at least 200 jobs at the start",
      shrank: "Shrank most",
      shrankNote: "Same threshold",
    },
    boards: {
      heading: "Job boards versus careers sites",
      // HTML. `boards` is a list of linked board names, each with its change
      text: (v: { growth: string; boardGrowth: string; boardShare: number; boards: string; directChange: string; directFrom: string; directTo: string }) =>
        `Workog reads two kinds of source: companies' own careers sites, and job boards that list many employers. Of the ${v.growth} extra tech jobs, ${v.boardGrowth} (${v.boardShare}%) came from the boards: ${v.boards}. Jobs on the companies' own careers sites grew ${v.directChange}, from ${v.directFrom} to ${v.directTo}.`,
      remote: (v: { from: string; to: string; change: string; share: number }) =>
        `Arbeitnow lists mostly jobs in Germany and We Work Remotely only remote jobs, which goes a long way to explain why Germany and the remote count grew faster than the rest. Remote jobs went from ${v.from} to ${v.to} (${v.change}), ${v.share}% of all open tech jobs. Part of a board's growth is the board covering more of the market, not employers hiring more.`,
      adding: "Companies adding the most jobs",
      cutting: "Companies cutting the most",
    },
    technologies: {
      heading: "Technologies",
      // HTML. `fastest` is a list of linked technology names, each with its change
      text: (v: { first: string; firstCount: string; second: string; third: string; fastest: string }) =>
        `${v.first} is named in the most postings (${v.firstCount}), then ${v.second} and ${v.third}. Among technologies with at least 500 postings, the fastest growing were ${v.fastest}.`,
    },
    doctors: {
      heading: "Jobs for doctors by country",
      text: (v: { first: string; firstCount: string; second: string; secondCount: string }) =>
        `The doctor section draws on Europe's public job services and hospital groups, so its map looks nothing like the tech one. ${v.first} leads with ${v.firstCount} open jobs, then ${v.second} with ${v.secondCount}.`,
      note: (end: string, base: string) => `Open jobs for doctors on ${end} and the change since ${base}.`,
      // HTML. `top` is a specialty name; `fastest` is a list of linked specialty names, each with its change
      specialties: (v: { top: string; topCount: string; fastest: string }) =>
        `By specialty, ${v.top} has the most openings (${v.topCount}). Among specialties with at least 300 jobs, ${v.fastest} grew fastest.`,
    },
    how: {
      heading: "How to read these numbers",
      // HTML, one list item each
      items: (v: { sources: string; boards: number; start: string; openSource: string }) => [
        `<strong>Open jobs, not hires.</strong> A count is how many postings were open at the end of a day. A company can fill a role and leave it up, or hire without posting.`,
        `<strong>Only the sources Workog reads.</strong> ${v.sources} tech sources, mostly large US-based companies plus ${v.boards} job boards, and Europe's public job services for doctors. Countries where those sources post little look smaller than their real market.`,
        `<strong>Like with like.</strong> Changes never compare across a day when Workog added or lost sources, which is why this article starts on ${v.start}.`,
        `<strong>Check them yourself.</strong> The daily snapshots behind every number are in the <a href="${v.openSource}">open-source repository</a>, under <code>data/history</code>.`,
      ],
    },
    more: {
      heading: "Follow the numbers",
      // HTML, one list item each
      items: (v: { analytics: string; techReport: string; medReport: string; locations: string; medLocations: string; ai: string }) => [
        `<a href="${v.analytics}">Tech analytics</a>: daily trends by company, technology and country`,
        `<a href="${v.techReport}">Tech hiring report</a> and <a href="${v.medReport}">doctor job market report</a> for this month, updated daily`,
        `<a href="${v.locations}">Tech jobs by location</a> and <a href="${v.medLocations}">doctor jobs by location</a>`,
        `Or ask your assistant, after you <a href="${v.ai}">connect it to Workog</a>: "How has the number of tech jobs in Germany changed this month?"`,
      ],
    },
  },

  privacy: {
    title: "Privacy policy",
    description: "What Workog's website and MCP server collect, why, who else receives it, how long it's kept and what you can do about it.",
    // HTML
    lede: `Workog lists open jobs. You don't need an account to use it, and it never asks for your name, email, CV or any other personal details. This policy covers the website at workog.com and the Workog MCP server at <code>https://workog.com/mcp</code>, which AI assistants such as ChatGPT and Claude use to search Workog.`,
    short: {
      heading: "In short",
      // HTML, one list item each
      items: [
        `<strong>The MCP server doesn't keep what you search for.</strong> It answers each request and forgets it. It sets no cookies and has no accounts.`,
        `<strong>The website uses Google Analytics only if you accept it</strong> in the cookie notice. It counts visits and shows which pages are used.`,
        `<strong>Workog doesn't sell data</strong> and doesn't use it for advertising profiles.`,
        `<strong>You apply on the employer's site</strong>, not on Workog, so Workog never receives an application.`,
      ],
    },
    mcp: {
      heading: "The MCP server (ChatGPT, Claude and other AI assistants)",
      text: "When you ask your assistant for jobs, it sends Workog a tool request: for example a search for \"senior backend engineer\" in Berlin, or the ID of a job to read. Workog uses that request only to find the matching jobs and send them back.",
      // HTML, one list item each
      items: [
        `<strong>What Workog receives:</strong> the search terms and filters the assistant chooses to send (role, place, technology, specialty, company and so on), plus the technical details any web request carries, such as an IP address and the time. Workog doesn't receive your chat, your name or your account with the assistant.`,
        `<strong>What Workog keeps:</strong> nothing from the search. Requests are handled in memory and aren't written to a database or a log of searches. If a request fails, a technical error message is logged so the fault can be fixed.`,
        `<strong>No sign-in, no cookies, no tracking.</strong> The server doesn't identify you, link your requests together or build a profile.`,
      ],
      // HTML
      after: (v: { openai: string; anthropic: string }) =>
        `Your assistant app handles your conversation under its own privacy policy, for example <a href="${v.openai}">OpenAI's</a> or <a href="${v.anthropic}">Anthropic's</a>. Please don't put personal details such as health information or ID numbers into a job search: Workog doesn't need them.`,
    },
    website: {
      heading: "The website",
      // HTML, one list item each
      items: (v: { google: string; cookies: string }) => [
        `<strong>Google Analytics, only with your consent.</strong> The cookie notice asks before anything is loaded. If you accept, Google Analytics sets cookies and sends Google the pages you view, your browser and device type, the page that sent you, your approximate location and, from it, your IP address. Workog uses this to see which pages people use and where visits come from. Google processes it under <a href="${v.google}">Google's privacy policy</a>.`,
        `<strong>Your choice.</strong> Your browser stores your answer as <code>analytics-consent</code> in local storage so the notice doesn't come back. It never leaves your device. If you decline, Google Analytics isn't loaded at all.`,
        `<strong>Settings.</strong> A <code>list-sort</code> cookie remembers whether you sort lists by most jobs or A–Z. It holds only that choice. Every cookie and stored setting is listed on the <a href="${v.cookies}">cookie consent</a> page.`,
        `<strong>Links out.</strong> Job pages link to the employer's or job board's own posting, and some pages show a labelled ad for cvsha.com or taskek.com. Nothing is sent to those sites unless you click; when you do, their own privacy policies apply. The ad link carries campaign tags saying which Workog placement you came from, not who you are.`,
      ],
    },
    postings: {
      heading: "Job postings",
      // HTML
      text: (v: { email: string; issues: string }) =>
        `Workog republishes job postings that employers and public job services have published, with a link to the original. A posting can name a recruiter or hiring contact because the employer put it there. If you are named in a posting and want it removed from Workog, email <a href="mailto:${v.email}">${v.email}</a> or <a href="${v.issues}">open an issue</a> with the job's link and it will be taken down.`,
    },
    recipients: {
      heading: "Who else receives data",
      who: "Who",
      whatFor: "What for",
      digitalOcean: "Hosts the website and the MCP server, so it handles every request, including IP addresses, to deliver and protect the service.",
      google: "Google Analytics on the website, as described above.",
      after: "Workog doesn't sell or rent personal data, and only shares it beyond the companies above when the law requires it.",
    },
    retention: {
      heading: "How long data is kept",
      // HTML, one list item each
      items: [
        `<strong>MCP searches:</strong> not kept. Each request is gone once it's been answered.`,
        `<strong>Error logs and hosting request logs:</strong> kept only as long as DigitalOcean's log retention lasts, then deleted automatically.`,
        `<strong>Google Analytics:</strong> at most 14 months, the longest Google Analytics allows; reports only ever show totals.`,
      ],
    },
    choices: {
      heading: "Your choices",
      // HTML, one list item each. "Cookie settings" is the footer button's label (cookieSettings in ../en.ts)
      items: (v: { email: string; issues: string }) => [
        `The MCP server works without any personal data. You can disconnect it from your assistant at any time in that app's settings.`,
        `Google Analytics runs only if you accept it. You can change your answer at any time with <strong>Cookie settings</strong> at the bottom of every page; withdrawing consent stops it from loading again. Workog works the same without it.`,
        `You can ask what data about you Workog has, or ask for it to be corrected or deleted, by emailing <a href="mailto:${v.email}">${v.email}</a> or <a href="${v.issues}">opening an issue</a>. If you're in the EU or UK, you also have the right to complain to your data protection authority.`,
      ],
    },
    changes: {
      heading: "Changes",
      // HTML
      text: (v: { history: string }) =>
        `If this policy changes, the new version is published here with a new date. The history of every change is public in the <a href="${v.history}">repository</a>.`,
    },
    contact: {
      heading: "Contact",
      // HTML
      text: (v: { email: string; issues: string }) =>
        `Questions about this policy or your data: <a href="mailto:${v.email}">${v.email}</a> or <a href="${v.issues}">github.com/myorb/workog/issues</a>.`,
    },
    // HTML
    next: (v: { terms: string; cookies: string; ai: string }) =>
      `See also the <a href="${v.terms}">terms of use</a>, the <a href="${v.cookies}">cookie consent</a> page and <a href="${v.ai}">how to connect your AI assistant to Workog</a>.`,
  },

  terms: {
    title: "Terms of use",
    description: "The terms for using Workog's website, job data, API and MCP server.",
    // HTML
    lede: `These terms cover workog.com, its job index under <code>/api/v1</code> and the Workog MCP server at <code>https://workog.com/mcp</code>. By using any of them you agree to these terms.`,
    what: {
      heading: "What Workog is",
      text: "Workog is a free, read-only list of open jobs, collected once a day from companies' careers sites, job boards and public job services. It doesn't take applications, sign you up for anything or contact employers. You apply on the employer's or job board's own site, under their terms.",
    },
    information: {
      heading: "The job information",
      items: [
        "Postings are the employers' own text, shown as published. Workog doesn't check them and can't promise they're accurate, complete or still open: a job can close between daily runs.",
        "Counts and reports describe the jobs Workog found at a given run, not the whole job market.",
        "Nothing on Workog is career, legal or financial advice. Check the original posting before you apply.",
      ],
    },
    api: {
      heading: "Using the API and the MCP server",
      // HTML, one list item each
      items: (v: { license: string }) => [
        `Use them at a reasonable rate. Don't try to overload, break or get around the service, and don't use it to send spam or for anything unlawful.`,
        `The service may change, slow down or stop without notice, and access can be blocked for anyone who abuses it.`,
        `The <a href="${v.license}">code and data</a> are open under the MIT license. Job postings remain the work of the employers who published them.`,
      ],
    },
    warranty: {
      heading: "No warranty",
      text: "Workog is provided \"as is\", without warranties of any kind. As far as the law allows, Workog isn't liable for any loss that comes from using it or relying on its information, including a job that turns out to be closed, changed or not what it seemed.",
    },
    privacy: {
      heading: "Privacy",
      // HTML
      text: (v: { privacy: string }) => `How Workog handles data is in the <a href="${v.privacy}">privacy policy</a>.`,
    },
    changes: {
      heading: "Changes and contact",
      // HTML
      text: (v: { email: string; issues: string }) =>
        `New versions of these terms are published here with a new date. Questions or problems: <a href="mailto:${v.email}">${v.email}</a> or <a href="${v.issues}">github.com/myorb/workog/issues</a>.`,
    },
  },

  cookies: {
    // the page's title is cookieLink in ../en.ts ("Cookie consent")
    description: "Which cookies and browser storage Workog uses, what each one is for, how long it lasts and how to change your choice.",
    lede: "Workog works without cookies. It stores a couple of small settings in your browser so the site remembers your choices, and it uses Google Analytics cookies only if you allow them in the cookie notice.",
    choice: {
      heading: "Your choice",
      // HTML. "Accept", "Decline" and "Cookie settings" are the buttons' labels (cookieOk, cookieNo, cookieSettings in ../en.ts)
      accept: `<strong>Accept</strong> loads Google Analytics, which sets the cookies listed under "Analytics" below.`,
      decline: `<strong>Decline</strong> keeps Google Analytics off. Nothing is sent to Google and the site works the same.`,
      // HTML. `open` is a button that opens the cookie settings, labelled with `openSettings`
      change: (v: { open: string }) =>
        `You can change your answer at any time: ${v.open}, or use <strong>Cookie settings</strong> at the bottom of every page.`,
      openSettings: "open cookie settings",
    },
    table: { name: "Name", type: "Type", setBy: "Set by", whatFor: "What for", lasts: "Lasts" },
    necessary: {
      heading: "Necessary: always on",
      text: "These only remember settings you chose. They never leave your device except as part of normal requests to workog.com, and they don't identify you.",
      localStorage: "Local storage",
      cookie: "Cookie",
      consent: "Your answer to the cookie notice, so it doesn't ask again.",
      consentLasts: "Until you clear it",
      sort: "Whether lists are sorted by most jobs (∑) or A–Z, so every page uses your choice.",
      sortLasts: "1 year",
    },
    analytics: {
      heading: "Analytics: only if you accept",
      // HTML
      text: (v: { privacy: string; cookies: string }) =>
        `Google Analytics counts visits and shows which pages are used and where visitors come from. Workog only ever looks at totals. Google processes the data under <a href="${v.privacy}">Google's privacy policy</a>; see also <a href="${v.cookies}">how Google uses cookies</a>.`,
      ga: "Tells visits from the same browser apart.",
      gaId: "Keeps track of the current visit.",
      lasts: "2 years",
      after: "If you decline, or later withdraw consent, Google Analytics isn't loaded and doesn't set these cookies. Cookies it set before you withdrew stay in your browser until they expire or you delete them in your browser's settings.",
    },
    ads: {
      heading: "No advertising cookies",
      text: "Workog doesn't use advertising or social media cookies. Some pages show a labelled ad for cvsha.com or taskek.com; it's a plain link, and nothing is sent to those sites unless you click it.",
    },
    changes: {
      heading: "Changes and contact",
      // HTML
      text: (v: { history: string; email: string; issues: string }) =>
        `If the cookies Workog uses change, this page is updated with a new date; every change is public in the <a href="${v.history}">repository</a>. Questions: <a href="mailto:${v.email}">${v.email}</a> or <a href="${v.issues}">github.com/myorb/workog/issues</a>.`,
    },
    // HTML
    next: (v: { privacy: string; terms: string }) =>
      `See also the <a href="${v.privacy}">privacy policy</a> and <a href="${v.terms}">terms of use</a>.`,
  },
};

export type InfoMessages = typeof en;
