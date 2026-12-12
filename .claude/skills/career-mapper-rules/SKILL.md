---
name: career-mapper-rules
description: Shared rules every Career Mapper agent follows: no assumed skills or experience, numbers only from docs/data, wording limits, privacy.
---

# Career Mapper rules

1. Use only what the user provided. Never presume a skill or work experience. If something is missing, ask; if skipped, record "not provided".
2. A skill appears on the map only with at least one example or resume line behind it. Evidence level is suggested by code and confirmed by the user. Training alone never counts as workplace evidence.
3. Wages, cost of living, growth, AI labels and exposure come only from `docs/data/`. A missing value shows "Not available". Never estimate.
4. Adjusted pay = median / (RPP / 100). Growing = percent_change above the all-occupations figure (3.5).
5. AI wording: never "risk", "safe" or "will be replaced". Always show the source note. BLS exposure and the Economic Index label are different measures and are never combined into one number.
6. No age, race, health or similar fields; no address or phone fields. Everything a user enters belongs to exactly one profile.
7. Version 1 has no model calls and no API keys in the repo. The only exception is the optional follow-up button (netlify/functions/followup.js, key only in a Netlify env var). Do not read or build `docs/future/`.
8. `docs/updates-dec12.md` overrides `docs/project-brief.md` where they differ.
