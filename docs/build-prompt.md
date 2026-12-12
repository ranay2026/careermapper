# Prompts used with the build team

**Build (step 2)**
@agent-orchestrator Build version 1 exactly as described in docs/project-brief.md, with the changes in docs/updates-dec12.md, nothing more. Product manager writes requirements first, then pick the simplest stack that deploys on Netlify from this repository (a static front end is fine). No model calls and no API keys. Wages, cost of living, growth, AI exposure and skills come only from docs/data/; show "Not available" for blanks. Build local profiles as described in docs/profiles.md first, since every screen saves to the active profile. Build the three sample users from docs/sample-users/ as demo profiles. Match mockup/index.html for the five main screens. Run independent work in parallel. QA runs docs/test-cases.md and reports pass or fail for each. Security checks the repository for keys and personal details. Add a Resources page, netlify.toml and a README with deploy steps. Push to main and report what is done and what is left.

**Fix round**
@agent-orchestrator QA failures: [paste]. Fix only these, re-run those tests and report. Do not add features.
