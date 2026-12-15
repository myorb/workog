# Job autopilot

A Claude Code plugin that runs your job search end to end with two MCP servers you already have:

- **Workog** (`workog` plugin) finds open jobs posted since the last run.
- **cvsha** (`https://mcp.cvsha.com/mcp`, sign in with your cvsha account) holds your master resume, the tailored copies, cover letters and the application tracker.

```
job-scan ──▶ job-prepare ──▶ job-apply ──▶ you click Submit
Workog       cvsha: resume     browser:
search +     copy, cover        fills the
fit score    letter, tracker    employer's form
```

Nothing is ever submitted to an employer without you. `job-apply` fills the form and stops; you review it and click Submit. Scheduled runs only scan and prepare.

## Install

For personal use it isn't listed in the public Workog marketplace yet. Install the `workog` plugin as usual, then load this one from a checkout of the repo:

```bash
claude plugin marketplace add https://workog.com/claude/marketplace.json
claude plugin install workog@workog
claude --plugin-dir /path/to/workog/plugins/job-autopilot
```

To publish it later, add an entry for `plugins/job-autopilot` to `.claude-plugin/marketplace.json`.

Then:

```
/job-autopilot:autopilot-setup senior React roles, remote in the EU
/job-autopilot:autopilot
```

Applying needs a browser Claude can drive: Claude in Chrome, or the Claude app's built-in browser.

## Your data

State lives in `~/.job-autopilot/`: `profile.json` (what to look for and your form details), `ledger.jsonl` (every job looked at, so nothing is done twice), `runs/` (daily shortlists) and `files/` (downloaded PDFs).
