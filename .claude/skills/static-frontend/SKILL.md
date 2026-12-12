---
name: static-frontend
description: Build a static, no-build-step web app that deploys on Netlify.
---

# Static front end

Plain HTML, CSS and JavaScript in `site/`. Copy `docs/data/*.csv` to `site/data/` at build time of the repo (commit the copies). Fetch with relative URLs. Escape all user text before inserting into the page. No external scripts or fonts, so the page works offline from the files.
