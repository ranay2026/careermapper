---
name: netlify-deploy
description: Configure Netlify to publish the static site and write deploy steps.
---

# Netlify deploy

`netlify.toml`: `[build] publish = "site"` and no command. README steps: Netlify > Add new site > Import from GitHub > pick the repository > publish directory `site` > Deploy. Do not change Netlify settings by hand when a deploy fails; read the build log.
