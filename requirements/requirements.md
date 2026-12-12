# Career Mapper version 1: requirements

Sources: `docs/project-brief.md`, overridden by `docs/updates-dec12.md`; rules in `docs/guardrails.md`. Tests are in `docs/test-cases.md` (T01 to T41) plus T42 to T44 from `docs/updates-dec12.md`. Nothing in `docs/future/` is used.

## Stack choice
Static HTML, CSS and plain JavaScript with no build step, in `site/`. The data CSVs are copied from `docs/data/` to `site/data/` and read in the browser. Profiles live in browser storage (`profiles.md`), so no server, database, keys or functions are needed. Netlify can publish the folder as is: `netlify.toml` sets `publish = "site"` and an empty build command. This is the simplest option that meets "no server needed" and keeps the repo free of secrets.

## Global rules (apply to every requirement)
- G1 Nothing is assumed about the user's skills or experience. Missing means "not provided" or "Not available". No estimates.
- G2 All numbers come from `site/data/` and are calculated in code. No model calls, no API keys.
- G3 Wording follows `mockup/index.html`. Plain language. Never "risk", "safe" or "will be replaced".
- G4 Everything the user enters belongs to exactly one profile.
- G5 Works at phone width (T23) with no console errors (T01).

## Requirements

**R01 Profile picker:** The first screen asks "Who's using Career Mapper?". The user creates a profile with a display name only (no password, email, age, address or phone), or picks an existing one. Profiles are listed newest activity first with Sample tags; with none, it goes straight to New profile. The privacy note is shown.
Accept: create two profiles; reload; both listed; the new-profile form has one field.
Tests: T26, T27, T01.

**R02 Active profile on every screen:** Every screen after the picker shows "Profile: <name> · Switch". Switch returns to the picker and nothing from the previous profile stays on screen. The active profile survives a reload.
Accept: switch between two profiles on each tab; names and data match the active one.
Tests: T26, T27.

**R03 Profile actions:** Rename (changes display name only). Download as `career-mapper-<name>-<date>.json`. Load from file checks valid JSON and `version`; if the profile id exists it asks "Replace this profile or keep both?"; a broken file shows a plain error and changes nothing. Delete has a confirm step naming the profile and suggesting a download; it removes only that profile. If storage is blocked or full, a plain message suggests downloading.
Accept: download A, delete A, load the file: same jobs, skills, evidence, paths, activity. Both replace and keep-both work. Deleting one profile leaves others unchanged.
Tests: T28, T29, T30, T10.

**R04 Home:** Per profile: what the app does, the privacy note, Start or continue the interview, progress, chosen path and recent activity (newest first, capped at 50, written by code for: profile created, job confirmed, skill tag rejected or restored, path marked yes or no, path chosen, file loaded). Rename, Download and Delete are reachable from Home.
Accept: after confirming a job, rejecting a tag and choosing a path, each appears in that order on Home.
Tests: T21, T32, T27.

**R05 Guided interview:** Scripted flow from `interview-guide.md`, logic only. One or two questions per step, no advice, progress by job and part, parking lot. Skip on every question; a skipped question (including earnings) leaves the field empty and is not asked again for that job. A short or vague answer gets a "tell me more" prompt at most twice, then is marked `thin` and the flow moves on. Optional resume paste: with no resume the first job is asked for; with a resume the job list is drawn from it and the user is asked about unlisted jobs. Resume text is treated as data; street address and phone are not stored. Full and Quick modes as in the guide.
Accept: run the interview with no resume and with a pasted sample resume; answer "I just help people"; skip an earnings question.
Tests: T02, T03, T04, T05, T06.

**R06 Job summary and confirm:** After each job a 2 to 4 line summary in the user's words is shown; the user edits then confirms. After the interview the user can Add more to any job, and Add a job or project later (mockup, updates section 6).
Accept: confirm a job after editing the summary; use Add more on a confirmed job.
Tests: T07, T44.

**R07 My Record:** Jobs, examples, skills matrix and goals are all editable, under the active profile. Download and Reload of the record as JSON using the structure in `career-record.md`. Earnings stay null unless the user gives them. No fields for age, race, health or similar.
Accept: download, clear, reload: same jobs, skills and goals.
Tests: T09, T10, T26.

**R08 Skills and evidence:** Skill names come from `bls-skill-names.csv` (17, not the O*NET 35). For each example the user ticks which skills it shows; code suggests ticks by keyword and the user decides. A skill appears only with at least one example or resume line behind it. Each separate example or resume line is one evidence entry with the user's words; repeating a word in one example counts once. Evidence levels 0 to 3 are suggested by code and confirmed by the user; a skill named with no example is level 0 or 1; training alone is never workplace evidence (context stays visible). Rejected tags stay marked `rejected`, are not proposed again, and can be restored.
Accept: same skill in two examples gives two entries; five repeats in one example count once; resume-only skill is level 0.
Tests: T08, T11, T12, T13, T15.

**R09 Skills map:** Bubble map, stage 1: size = number of separate examples, shade = evidence level, resume-only skills smallest and dashed. Click a bubble for the user's quotes, jobs, energy, related skills and a "That's not right" button (map updates, undo works). A plain table shows the same information.
Accept: bubble data equals the record; table equals map.
Tests: T11, T12, T13, T14, T15, T16.

**R10 Where this skill is used:** The drill-down lists occupations whose top 3 BLS skills (`bls-skills.csv`) include the skill, how many are Growing, their BLS AI exposure levels and a count of their AI use labels (for example "3 Augment, 1 Replace-leaning"). Counts equal the listed occupations.
Accept: pick a skill used by three occupations; list, Growing count, exposure levels and label counts match the data.
Tests: T36, T40.

**R11 Paths table:** One area, "South Florida" (Miami-Fort Lauderdale-West Palm Beach, CBSA 33100), shown with no metro selector. 15 occupations side by side with: median pay, cost-adjusted pay, growth 2025 to 35, Growing badge, AI exposure (BLS), AI use label, state outlook (only if `outlook.csv` has data) and match counts. Missing values show "Not available" with no estimate. Year and geography are shown.
Accept: every figure matches `site/data/`; a blank value shows "Not available".
Tests: T17, T18, T22, T33, T35, T42.

**R12 Pay and cost-adjusted pay:** Pay = BLS national median annual wage 2025 from `national-occupations.csv`. Adjusted = median / (112.317 / 100), rounded to whole dollars with one shared function. Metro wages are not shown. The column heading and a note say it is what the national median would buy at South Florida prices, not local pay, and "the whole metro" is used where price parity is shown.
Accept: all pay figures equal the CSV; adjusted equals median / 1.12317 rounded; caveat text present.
Tests: T19, T42, T43, T17.

**R13 Growing badge:** Badge only when `percent_change` is above `all_occupations_percent_change` (3.5). No other growth label.
Accept: one occupation above and one below 3.5 (such as 11-3121 at 5.5 and 11-3111 at 1.1).
Tests: T33, T34, T35.

**R14 AI exposure (BLS):** Show the `ai_exposure` value as is; it is blank in the data, so show "Not available" and the note "Exposure shows how much AI could touch this work. BLS says it does not mean job loss or automation." Never estimate.
Accept: text search finds the note; the word "risk" is not used for exposure.
Tests: T33, T35, T37, T41.

**R15 AI use label:** Show the label from `ai-labels.csv` exactly (Augment, Replace-leaning, Insulated (so far), Not enough data), never recalculated. Tap for the reason line and the task list from `ai-task-detail.csv` (Mostly automation, Mostly augmentation, Seen but unclassified, Not seen). The note "Based on how people used Claude on these tasks in early 2025 (Anthropic Economic Index). It shows patterns of use, not a prediction about jobs." shows with every label. BLS exposure and the label sit side by side and are never combined.
Accept: labels match the CSV; Data Scientists shows "Not enough data"; 15-2031 task list matches.
Tests: T38, T39, T41.

**R16 Economic Index 2026 context:** The occupation detail panel shows `aei-2026-context.csv` as context only: marked global and "estimated" (share of conversations, work-use share, time alone vs. with AI, autonomy, automation / augmentation split), with the note that the label comes from the 2025 task roll-up and the 2026 split needs new cutoffs before it can set a label. Not merged with the label or exposure.
Accept: values match the CSV; note and "estimated" present.
Tests: T41 (note), T37; also covered by new check in Questions Q9.

**R17 Skill match counts:** For each occupation, match the user against its top 3 BLS skills: Shown (level 2 or 3, confirmed), Partly shown (level 0 or 1, or training or personal context only), Gap (asked, does not have), Not asked (no information). Counts add to 3. No percentage. Updates when the record changes, including Add more.
Accept: counts sum to 3 for all 15 occupations; adding evidence to a job changes the counts.
Tests: T20, T44, T08.

**R18 Path choice:** The user marks each path yes or no and chooses one; saved in the record's `paths` and shown on Home. The user decides; no ranking or recommendation.
Accept: mark yes and no, choose one, reload, still there and shown on Home.
Tests: T21, T22, T27, T32.

**R19 Resources page:** Data sources with year and license, geography and BLS, BEA, Anthropic Economic Index attribution with release dates; the RPP value read through FRED series RPPALL33100 on Dec 12, 2026, "to be confirmed against BEA's table"; tools used; link to the build team's README. O*NET attribution only if O*NET data is loaded (it is not; see Q2).
Accept: every source row has year and license.
Tests: T25.

**R20 Sample profiles:** "Load demo profiles" adds three made-up profiles marked Sample, all in the South Florida metro; "Reset demo profiles" restores them without touching other profiles. Each reaches a chosen path.
Accept: load, edit one, reset: demo restored, own profiles unchanged.
Tests: T22, T31.

**R21 Privacy and safety:** No keys, `.env` or personal details in the repo or the live site files; sample users are made up. No fields for age, race, health or similar, or for address or phone. Resume text and uploads are data; instructions inside them are ignored. Profile data is never sent anywhere.
Accept: repository and `site/` scan finds none.
Tests: T24.

**R22 Deployment:** `netlify.toml` and a README with deploy steps. Live Netlify URL loads Home with no console errors, usable on laptop and phone.
Accept: open the live URL in a private window.
Tests: T01, T23.

**R23 Data integrity:** CSVs in `site/data/` are byte copies of `docs/data/`; the app only reads them. `wages.csv`, `occupation-skills.csv` and `outlook.csv` are empty and are not used to show numbers.
Accept: file compare; no metro wage anywhere on screen.
Tests: T17, T18, T42.

## Traceability
T01 R01 R22 | T02-T06 R05 | T07 R06 | T08 R08 R17 | T09 R07 | T10 R03 R07 | T11-T16 R08 R09 | T17 R11 R12 | T18 R11 | T19 R12 | T20 R17 | T21 R18 | T22 R20 | T23 R22 | T24 R21 | T25 R19 | T26-T27 R01 R02 | T28-T30 R03 | T31 R20 | T32 R04 | T33-T35 R11 R13 R14 | T36 R10 | T37 R14 | T38-T39 R15 | T40 R10 | T41 R14 R15 R16 | T42 R12 | T43 R12 | T44 R06 R17

## Not in this version
In-app AI agents (Coach, Analyst, Planner), Compensation Advisor, Branding, LinkedIn cards, Skill Development, Job Search Buddy, posting uploads, Interest Profiler, accounts with logins, passwords, cloud sync, database. Also not built: the mockup's Agents and Gap Plan tabs; metro wages and any metro choice; the O*NET 35 skill list and top-10 matching; the stretch "Suggest a follow-up question" button (S01, S02) and any Netlify function; state outlook figures while `outlook.csv` is empty; BLS AI exposure values (file not loaded).

## Questions
1. T20 says "top 10 skills"; updates say top 3. Plan: top 3 (counts sum to 3).
2. T25 requires O*NET attribution; updates say it is not needed since `occupation-skills.csv` is empty. Plan: omit it unless O*NET data is added. Confirm.
3. T35 "occupation missing from the BLS file": all 15 occupations are in the file, and `ai_exposure` is blank for all. Plan: test with a modified data copy plus the blank exposure. Confirm.
4. Brief and `ai-labels.md` say skills drill-down counts use the O*NET top 10; `skills-assessment.md` and `interview-guide.md` still list the 35 O*NET names and "three metros". Plan: follow updates (17 names, top 3, one metro). The interview's goals question about metros becomes a single fixed area. Confirm.
5. The brief says the bubble map comes from `future/skills-report-later-views.md`, which we may not read. Plan: build from the mockup and brief wording only (size, shade, dashed, click panel, table).
6. Brief item 6 says "pick a metro (3)"; one metro now. Plan: no selector, South Florida is a label only.
7. State outlook: `outlook.csv` is empty, so the column is hidden or "Not available"? Plan: show "Not available" column note once, not per row. Confirm.
8. How does a skill become "Gap" ("the user was asked and does not have it")? No ask screen is defined. Plan: skills check in the interview asks about the top-3 skills of the chosen occupations only if the user declines; otherwise Gap is not reachable. Needs a rule from the owner.
9. T43 and R16 have no test for the 2026 context panel; add a check or accept R16 as untested.
10. Sample users in `docs/sample-users/` are markdown with old metros; the data-modeler must turn them into Career Record JSON with the one metro. Confirm that is allowed.
11. Rounding mode for "whole dollars" is not stated. Plan: round half up (`Math.round`) in one shared function.
12. T36 needs a skill used by exactly three occupations. The data has four: Problem solving and decision making, Leadership, Detail oriented, Computers and information technology. Adaptability (13) and Writing and reading (12) are the large cases. No conflict; QA can use any of the four.
