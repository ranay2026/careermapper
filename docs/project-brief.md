# Career Mapper: project brief (scaled-back version 1)

A web app where a person builds a record of their work history, sees their skills as a clickable map and compares career paths against market data. No AI model runs inside the app. The AI team is the build team that makes it.

Why scaled back: the assignment is to build any app with a team of synthetic employees and deploy it to Netlify. The team is the point; the app must work on a live link.

## What to build (everything here, nothing else)

1. **Profile picker (first screen):** a "Who's using Career Mapper?" picker. Create a profile with a display name only (no password, no email), or pick an existing one. Every screen shows the active profile's name and a Switch profile link. Each profile has rename, download (JSON), load from file, and delete with a confirm step. Details in `profiles.md`.
2. **Home (per profile):** what the app does, privacy note, Start or continue the interview, progress, chosen path and recent activity for the active profile.
3. **Guided interview:** a scripted flow from `interview-guide.md`. One or two questions per step, skip on every question, a "tell me more" prompt for short answers (at most two, then mark `thin`), a summary to confirm after each job. Resume paste is optional. Logic only; no model.
4. **My Record:** jobs, examples, skills and goals, all editable. Download as JSON and reload. Stays in the browser, under the active profile.
5. **Skills map:** for each example the user ticks which of the 35 skill names it shows (code suggests ticks by keyword; the user decides). Bubble map from `future/skills-report-later-views.md`, stage 1 only: size = number of separate examples, shade = evidence level, click for the user's own words, related skills and a "That's not right" button. The drill-down also shows **Where this skill is used**: which of the 15 occupations list it in their top 10 O*NET skills, how many of those are Growing, their AI exposure levels and a count of their AI use labels. Plus a plain table of the same data.
6. **Paths:** pick a metro (3) and see the 15 occupations side by side: median pay, cost-adjusted pay, US growth 2025–35 with a **Growing** badge, AI exposure (BLS), AI use label (Economic Index, tap for the task list; see `ai-labels.md`), and match counts against the user's skills (Shown / Partly / Gap / Not asked). State outlook shows too if `outlook.csv` has data. The user marks each path yes or no and chooses one; it is saved in the record.
7. **Resources page:** data sources with year and license, O*NET attribution, tools used, link to the build team's README.
8. **Three made-up sample profiles** preloaded from a "Load demo profiles" button, marked *Sample*, so the demo can switch between people. A "Reset demo profiles" button restores them.

**Done looks like:** a made-up user creates a profile and goes from Home to a chosen path, then switching to another profile shows only that person's data, on the live Netlify site, on a laptop and a phone, with no errors.

## Rules (from guardrails.md, enforced in code)
- A skill appears on the map only with at least one example or resume line behind it.
- Evidence level is suggested by code and confirmed by the user. Training alone never counts as workplace evidence.
- Wages, cost of living, outlook, AI exposure and AI use labels come only from `data/`. AI use labels are pre-computed; the app never recalculates them. Missing value shows "Not available". Adjusted pay = median / (RPP / 100).
- **Growing** = the occupation's `percent_change` is above `all_occupations_percent_change` in the same BLS file. No other growth label.
- AI exposure shows the BLS label as is, with the note "Exposure shows how much AI could touch this work. BLS says it does not mean job loss or automation." Never "risk", never a made-up number.
- No age, race, health or similar fields anywhere. No street address or phone fields.
- Everything the user enters or does (answers, skills, evidence, rejections, path marks, chosen path) belongs to exactly one profile. Switching profiles never shows or mixes another profile's data.

## Not in this version
In-app AI agents (Coach, Analyst, Planner), Compensation Advisor, Branding, LinkedIn cards, Skill Development, Job Search Buddy, posting uploads, Interest Profiler, accounts with logins, passwords, cloud sync, database. Specs are in `docs/future/`. Do not read or build them.

## Stretch (only after everything above passes, Saturday at the earliest)
One optional "Suggest a follow-up question" button that calls the Claude API through a Netlify function (`ANTHROPIC_API_KEY` as an environment variable). If the call fails or no key is set, the button hides and the app works as before.

## Technical requirements
- Static front end that deploys on Netlify from the GitHub repository; `netlify.toml` included. No server needed for the required features.
- No keys or private data in the repository. Sample users are made up.
- Calculations, counting and matching run in code.
- Works on a phone-width screen.
- README with deploy steps.
