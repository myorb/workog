---
description: Scan Workog for new jobs that fit the autopilot profile, score each against the master resume, and write a shortlist. Use for "find new jobs for me", "what's new today", or as the first step of an autopilot run.
argument-hint: "[days back, default from profile]"
---

# Scan for fitting jobs

Needs `~/.job-autopilot/profile.json` with a `masterResumeId`; if it is missing, run the `autopilot-setup` skill first. Needs the Workog tools (`search_jobs`, `get_job`) from the `workog` plugin and the cvsha tools.

Days back: $ARGUMENTS (default: `postedWithinDays` from the profile)

## Steps

1. **Load.** Read the profile and `~/.job-autopilot/ledger.jsonl` (create it empty if missing). Call cvsha `get_resume` for `masterResumeId` and `list_applications` with `includeArchived: true`. A job is *known* if its Workog URL or apply URL is in the ledger, or its apply URL equals an application's `vacancyUrl`, or the same company + position is already tracked.
2. **Search.** For each target, call `search_jobs` with its filters, `query`, and `posted_within_days`. Drop known jobs, jobs from `excludeCompanies`, and duplicates across targets (same employer and title).
3. **Read.** Call `get_job` on every remaining job up to `maxPerRun × 3`, best search rank first. Drop jobs `get_job` reports as closed.
4. **Score** each job 0–100 against the master resume, in this order of weight:
   - hard requirements met (years, must-have stack, degree, language, work authorization, location rules for remote) — any clear miss of a dealbreaker or language caps the score at 40;
   - overlap of the posting's core skills with the resume's real experience;
   - seniority match;
   - nice-to-haves.
   Write one line of *why* and one line of *catch* for each. Judge only from the posting and the resume; don't assume skills the resume doesn't show.
5. **Record.** Append one JSON line per job read to the ledger:
   `{"at":"<ISO time>","workogUrl":…,"applyUrl":…,"company":…,"title":…,"score":…,"status":"shortlisted"|"skipped","why":…,"catch":…}`.
   Jobs scoring ≥ `minFitScore` are `shortlisted`, at most `maxPerRun` of them, best first; the rest `skipped`.
6. **Report.** Write `~/.job-autopilot/runs/<today>.md` with the shortlist (title, company, place, score, why, catch, Workog link, apply link) and a one-line count of what was skipped and why. Show the user the shortlist in the same form.

Don't create anything in cvsha in this step; `job-prepare` does that.
