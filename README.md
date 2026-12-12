# Career Mapper

## What this is

Career Mapper is a web app where a person builds a record of their work history, sees their skills as a clickable map, and compares career paths against market data.

- Everything you enter is stored in your own browser. There is no account and no server.
- Version 1 has no AI inside the app, except one optional "Suggest a follow-up question" button in the Interview. It calls a Netlify function and only works if you set `ANTHROPIC_API_KEY` (see below); without it the button hides. Wages, cost of living, growth and AI labels come from the data files in `site/data/` (sourced from `docs/data/`). Missing values show "Not available".
- Sample profiles and the sample resume are made up.
- Resources page: open the app and go to the Resources screen. It links to this README on GitHub.

## How the team was run

The app was built by a team of Claude Code agents defined in `.claude/agents/`, coordinated by an orchestrator agent. Each agent has its own model, role and skills: product manager (requirements), UX designer (screens and wording), data modeler (record and profile schema), front-end developer (screens), back-end developer (storage and matching), QA tester (runs `docs/test-cases.md`), security reviewer (scans for keys and personal details) and DevOps (Netlify setup and build logs). The orchestrator delegates the work and tracks status. QA results are in `qa/report.md`. Project rules are in `CLAUDE.md`.

## Deploy steps (Netlify)

No command line is needed. The only environment variable is optional: `ANTHROPIC_API_KEY`, for the follow-up button.

1. Sign in to Netlify.
2. Click **Add new site**, then **Import an existing project**.
3. Choose **GitHub** and pick the repository `ranay2026/careermapper`.
4. Check these settings:
   - **Publish directory:** `site`
   - **Build command:** leave empty
   - **Environment variables:** none required. Optional: `ANTHROPIC_API_KEY` (Site configuration > Environment variables). Never put the key in the repository. Set a spend limit in the Anthropic console.
5. Click **Deploy**. The site is live when the deploy status shows Published.

The file `netlify.toml` already sets the publish directory to `site` and sets no build command, so Netlify should fill these in for you. If a deploy fails, open the deploy's build log and read the error. Do not change the Netlify settings by hand to work around it.

## School-only note

This app was made for a class assignment (due Dec 14, 2026). It is a school project. Do not enter real personal, financial or health information into it. Do not put keys, passwords or `.env` files in this repository.
