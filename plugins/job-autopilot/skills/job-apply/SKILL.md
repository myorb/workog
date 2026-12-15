---
description: Open a prepared job's application page, fill in the form with the tailored resume, cover letter and profile details, and stop for the user to review and click Submit. Use when the user says "apply", "fill in the application" or picks jobs from a prepared list.
argument-hint: "[company or tracker application, or empty for all ready ones]"
---

# Fill in an application — the user submits

Input: $ARGUMENTS — a company, a cvsha application, or empty for every `prepared` job in `~/.job-autopilot/ledger.jsonl` without an `applied` or `abandoned` line.

## The rule

**Never submit an application, send a message to an employer, or create an account for the user on your own.** Fill the form, then stop: the user reviews it in the browser and clicks Submit themselves, or tells you in words to submit this one application. That OK covers one form only; ask again for the next. If they say "submit all", still show each filled form and get a yes per form.

## Steps, per job

1. **Files.** `get_resume_pdf` for the tailored resume and download it straight away (the link expires in minutes) to `~/.job-autopilot/files/<company>-<position>.pdf`. `get_cover_letter` for the letter text. Make a cover letter PDF too only if the form wants a file.
2. **Open** the apply link (the tracker's `vacancyUrl`) in the browser tools you have: Claude in Chrome when the user wants their own Chrome and its sign-ins, otherwise the Claude app's built-in browser. Read the page as text before clicking.
3. **Kinds of page.**
   - Greenhouse, Lever, Ashby, SmartRecruiters, Workable, Personio, Recruitee: a single form, usually no account. Fill it.
   - Workday, SuccessFactors, Taleo, iCIMS and others that need an account: stop and ask the user to sign in or create the account themselves, then continue.
   - A page that only says "apply by email": draft the email (to the address on the page, CV and letter attached) and show it; send nothing.
   - A login wall, CAPTCHA, or anything unexpected: stop, describe it in one line, and let the user take over.
4. **Fill.** Name, contact, links and location from the profile's `applicant` and the resume; upload the PDF; paste or upload the cover letter. For screening questions:
   - answer from the resume and profile only;
   - a question whose true answer you don't know (salary, notice period, authorization, start date, references, "how did you hear") — leave it empty, collect it, and ask the user in one message for all of them; save answers worth reusing to the profile;
   - demographic / EEO / disability questions: choose "decline to answer" unless the profile says otherwise;
   - never tick a consent or declaration on the user's behalf without saying which one in your summary.
5. **Stop before Submit.** Scroll to the Submit button without clicking it. Tell the user: the page is ready in the browser, what you filled, what you left for them, and any consent boxes. Wait.
6. **After they submit** (they say so, or the page shows a confirmation): `update_application` → `status: "applied"`, `appliedDate` today, notes keep the autopilot line. Append `{"at":…,"workogUrl":…,"status":"applied","applicationId":…}` to the ledger. If they skip it, append `"status":"abandoned"` and archive the tracker entry only if they say so.

Do one application at a time and finish each before opening the next.
