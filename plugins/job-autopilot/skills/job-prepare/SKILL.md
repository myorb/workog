---
description: For each shortlisted job, tailor a copy of the master resume on cvsha, write a cover letter, and add the job to the cvsha application tracker as ready to apply. Use after job-scan, or when the user says "prepare my application for this job".
argument-hint: "[Workog job link, or empty for today's shortlist]"
---

# Prepare applications

Input: $ARGUMENTS — a Workog job link, or empty to take every `shortlisted` job in `~/.job-autopilot/ledger.jsonl` that has no `prepared` line yet.

For each job, in order of score:

1. **Posting.** `get_job` for the full text and the apply link. If it has closed, append a `closed` ledger line and move on.
2. **Tailored resume.** `duplicate_resume` from `masterResumeId` with title `"<Position> — <Company>"`, then `update_resume` on the copy:
   - rewrite the summary for this role;
   - reorder and reword bullets so the experience the posting asks for comes first, using the posting's own terms where the resume already shows that skill;
   - reorder skills to put the posting's must-haves first; drop unrelated ones only if the list is long.
   **Only facts from the master resume.** Never add an employer, title, date, degree, certificate, number or skill the master doesn't have. If the posting needs something the user lacks, leave it out and mention it in the catch. `update_resume` replaces lists as a whole: send back every entry you keep.
   Match the resume's language to the posting's (cvsha resumes carry a language).
3. **Cover letter.** Write it yourself, 180–250 words, in the posting's language, from the tailored resume and the posting: why this company and role, two or three concrete matches, one line on availability. No clichés, no claims beyond the resume. Save with `create_cover_letter` (resumeId = the tailored copy, jobDescription = the posting).
4. **Tracker.** `create_application` with company, position, `status: "wishlist"`, `vacancyUrl` = the apply link, `vacancyText` = the posting, the resume and cover letter ids, and `notes`: `"autopilot: ready to apply · fit <score> · <Workog link>"`.
5. **Ledger.** Append `{"at":…,"workogUrl":…,"status":"prepared","applicationId":…,"resumeId":…,"coverLetterId":…}`.

Finish with a list: position, company, fit score, the resume `editorUrl`, and the tracker link, and ask the user to look over each resume before applying. Then offer `job-apply` for the ones they're happy with.
