# Posting to the Workog LinkedIn page through the API

What LinkedIn asks for before an app may post to a company page, and answers to
paste into its form. Checked against LinkedIn's documentation on 27 December 2026.

This repository is public: enter the legal name, address and any keys in
LinkedIn's form only, never here.

## Before you apply

- [ ] **A registered legal organization.** LinkedIn accepts only these, for commercial use. A private person can't apply.
- [ ] The organization's legal name and registered address, as in its register entry.
- [ ] A business email that can receive a verification mail, such as support@workog.com. Personal addresses such as Gmail are refused.
- [ ] A LinkedIn page for the same organization, where you are super admin.
- [ ] Website: https://workog.com
- [ ] Privacy policy: https://workog.com/info/privacy. It doesn't name the organization behind Workog yet. LinkedIn checks that the website belongs to the organization, so add the legal name there first.

## Create the app

1. Open https://www.linkedin.com/developers/apps and create a **new** app.
   - Name: `Workog Publisher` (names with "Linked" or "In" from LinkedIn's brand are refused)
   - Page: the Workog company page
   - Privacy policy: https://workog.com/info/privacy
   - Logo: `marketing/linkedin/logo.png`
2. On the app's **Settings** tab, verify it with the company page. A super admin has to confirm.
3. On the **Products** tab, request only **Community Management API**. The request is greyed out on an app that has any other product, so don't add "Share on LinkedIn" or "Sign In with LinkedIn" to this one.
4. Fill in the access form and confirm the verification mail.

A rejected app can't apply again: it takes a new app and a new form. So check every field first.

## Answers for the form

Change anything that isn't true for you before you send it.

**Use case:** Page Management

**What does your organization do?**

> Workog is a job search website. It counts open jobs from companies' own careers sites every day and publishes free hiring statistics at workog.com/analytics.

**How will you use the API?**

> We will use it to publish posts on our own LinkedIn Page. Once a day, our software prepares one post with hiring statistics from our own website and a chart image. A Page admin reviews each post and approves it before it is published. We will not manage Pages for other companies.

**What LinkedIn data will you access or store?**

> Only what is needed to publish: our Page's identifier, the access token of our Page admin, and the identifiers of the images and posts we create. We do not collect, store or export data about LinkedIn members, and we do not use LinkedIn data for advertising, sales or recruiting. The job statistics in our posts come from companies' public careers sites, not from LinkedIn.

**Who will use the app?**

> Only the admins of our own LinkedIn Page.

## After approval

There are two levels, and each has its own review:

| | Development | Standard |
| --- | --- | --- |
| Meant for | building and testing, within 12 months | live use |
| Limit a day | 500 calls per app, 100 per member | none |
| Extra to submit | nothing | a screen recording and test access for the reviewers |

One post a day fits well inside the Development limits, but LinkedIn describes that level as for testing, so plan to apply for Standard. The recording has to show a person giving the app access, a post going out to the page and, if the app has them, comments. Say in the recording which of these the app doesn't have. A script without screens is hard to show, so this step may need a small admin page.

## Sources

- https://learn.microsoft.com/en-us/linkedin/marketing/community-management-app-review
- https://learn.microsoft.com/en-us/linkedin/marketing/increasing-access
- https://learn.microsoft.com/en-us/linkedin/marketing/community-management/community-management-overview
- https://learn.microsoft.com/en-us/linkedin/marketing/restricted-use-cases
