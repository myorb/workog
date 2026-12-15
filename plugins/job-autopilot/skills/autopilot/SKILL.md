---
description: Run the job autopilot end to end — scan Workog for new fitting jobs, prepare tailored resumes and cover letters on cvsha, and line up the applications for the user to submit. Use for "run the autopilot", "apply to new jobs", "do my daily job search", or a scheduled daily run.
argument-hint: "[scan | prepare | apply | schedule]"
---

# Job autopilot

What to do: $ARGUMENTS (default: a full run)

A full run is three skills in order. Do each completely before the next:

1. **`job-scan`** — new jobs from Workog that fit the profile, scored against the master resume, written to `~/.job-autopilot/runs/<today>.md`. If there's no profile yet, run `autopilot-setup` first.
2. **`job-prepare`** — for the shortlist: tailored resume copy, cover letter, tracker entry with status "wishlist" (notes start `autopilot: ready to apply`).
3. **`job-apply`** — only when the user is here to review. It fills each form and **stops before Submit**; the user submits.

## Unattended (scheduled) runs

When nobody is watching — a scheduled task, cron, or "run it every morning" — do steps 1 and 2 only. Never open an application form or touch an employer's site in an unattended run. End with a short summary the user will read later: how many new jobs, the shortlist with fit scores, and the cvsha tracker link where the ready applications wait. The user starts `job-apply` when they're back.

To schedule it, use whatever the user's setup offers: a Claude Code scheduled task / trigger that runs `/job-autopilot:autopilot scan+prepare` each morning, or the OS scheduler running `claude -p "/job-autopilot:autopilot scan+prepare"`. Workog's data updates once a day around 05:00 UTC, so a run after 07:00 UTC sees the newest jobs.

## Arguments

- `scan` — step 1 only.
- `prepare` — step 2 on what's shortlisted and not yet prepared.
- `apply` — step 3 on what's prepared and not yet applied.
- `scan+prepare` — the unattended run.
- `schedule` — help the user set up the daily run, then stop.

## Limits worth telling the user

- cvsha plan limits apply to resumes and cover letters; if a create call reports a limit, stop preparing and say how many are waiting.
- Keep runs small (`maxPerRun`, default 5). A few well-fitted applications beat many generic ones, and every one still needs the user's review.
