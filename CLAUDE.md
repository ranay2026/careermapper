# Career Mapper: build team

Career Mapper is a web app where a person builds a record of their work history, sees their skills as a clickable map, and compares career paths against market data. **Version 1 has no AI inside the app, except one optional "Suggest a follow-up question" button (Netlify function, key in a Netlify environment variable; it hides if there is no key).** The AI team below builds it. Class assignment: build any app with your own AI agent team, deployed on Netlify (due Dec 14, 2026).

**Dec 13 addition:** an optional "Ask the interviewer (AI)" box on each interview part (`netlify/functions/interviewer.js`, same key). It only proposes wording; the person clicks to use it and presses Save. Demo-period feature, can be switched off by removing the key.

## Read first
1. `docs/project-brief.md` (what to build), then `docs/updates-dec12.md` (it wins where they differ).
2. `docs/test-cases.md` (done = these pass), `docs/guardrails.md`, `docs/career-record.md`, `docs/profiles.md`, `docs/screens.md`.
3. `mockup/index.html`: the approved clickable mockup for look and wording.
Do not read or build anything in `docs/future/` (later versions).

## The rule behind everything
No agent or screen assumes skills or experience the user did not provide. Numbers come from `docs/data/`, never from a model. Missing values show "Not available".

## The team (`.claude/agents/`)
| Agent | Model | Does |
|---|---|---|
| orchestrator | opus | Plans, delegates in order and in parallel, tracks status, reports |
| product-manager | sonnet | Requirements with acceptance checks; keeps scope to the brief |
| ux-designer | sonnet | Screens, wording, accessibility, phone width |
| data-modeler | sonnet | Record and profile schema, CSV contracts, calculation rules |
| front-end-developer | sonnet | The screens (static HTML, CSS, JS in `site/`) |
| back-end-developer | sonnet | Profile storage, load and save, validation, matching logic (no server) |
| qa-tester | sonnet | Runs `docs/test-cases.md`, reports pass or fail for each test |
| security-reviewer | sonnet | Keys and personal-detail scan, input handling |
| devops | haiku | `netlify.toml`, README deploy steps, reads build logs |
| meta-agent | opus | Adds or changes agents, skills and knowledge folders |

Each agent has skills in `.claude/skills/`, a knowledge folder in `.claude/knowledge/<agent>/`, a model and a personality (in its file).

## How to run it
- Build: `@agent-orchestrator Build version 1 exactly as described in docs/project-brief.md and docs/updates-dec12.md, nothing more. ...` (see `docs/build-prompt.md`).
- Fix round: `@agent-orchestrator QA failures: [paste]. Fix only these, re-run those tests and report. Do not add features.`
- Work products: `requirements/`, `design/`, `site/`, `qa/report.md`, `security/review.md`, `status.md`.

## Limits
No API keys, no `.env`, no personal details in the repository; sample users are made up. Wages, cost of living, growth and AI labels come from `docs/data/` only.
