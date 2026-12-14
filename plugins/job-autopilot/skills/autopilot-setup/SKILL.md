---
description: Set up or change the job autopilot profile — target roles, places, the master resume on cvsha, dealbreakers and the details application forms ask for. Use the first time the user runs the autopilot, or when they want to change what it looks for.
argument-hint: "[what you're looking for]"
---

# Set up the job autopilot

The autopilot keeps its state in `~/.job-autopilot/`:

| File | What it holds |
| --- | --- |
| `profile.json` | what to look for and the applicant's form details (template: `${CLAUDE_PLUGIN_ROOT}/templates/profile.json`) |
| `ledger.jsonl` | one line per job the autopilot has looked at, so no job is scored, prepared or applied to twice |
| `runs/YYYY-MM-DD.md` | the shortlist of each run |

The request, if any: $ARGUMENTS

## Steps

1. Read `~/.job-autopilot/profile.json` if it exists; otherwise copy the template there. Never overwrite a filled-in profile without showing the user what changes.
2. **Master resume.** Call cvsha `list_resumes` and ask which one is the master the autopilot tailors from (skip the question when there is only one). Store its id as `masterResumeId`. If cvsha isn't signed in, the first cvsha call starts the browser sign-in; tell the user that is what the window is for.
3. **Targets.** One entry per kind of job: `query` is the role in words; `technology`, `level`, `country`, `city`, `remote`, `company` are Workog `search_jobs` filters (comma-separated values match any). Ask only for what would change the search: role, seniority, place or remote, and the one or two must-haves. Check a target with Workog `count_jobs` and tell the user roughly how many open jobs it matches; widen or narrow until it is a sensible number.
4. **Dealbreakers and languages.** Things that rule a job out (language they don't speak, on-site in another country, contract type).
5. **Applicant details.** Fill `applicant` from the master resume (`get_resume`) first, then ask only for what forms often need and the resume doesn't say: work authorization, notice period, salary expectation, relocation. Leave a field empty rather than guess; the apply step will ask when a form needs it.
6. Save the profile, show it back in a few lines, and tell the user the next step: `/job-autopilot:autopilot` for a run now, and that a daily run can be scheduled (see the `autopilot` skill).

Everything in the profile stays on the user's machine; only cvsha (their own account) and the employer's form ever see applicant details, and the employer only when the user submits.
