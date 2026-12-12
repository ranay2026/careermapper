# QA notes (learned in round 1, 2026-12-12)

- Playwright lives at /opt/node-tools/node_modules/playwright; Chrome at /usr/bin/google-chrome (launch with --no-sandbox). Serve `site/` with `python3 -m http.server`.
- The app exposes `window.App` and `window.CM`; reading `App.rec` / `App.iv.chat` in `page.evaluate` is the fastest way to compare screens to the record.
- Interview driver trick: answers under 4 words trigger the "tell me more" loop and eat sends; use 5+ word answers when scripting.
- Tell apart: Coach text in the chat lags one step (known defect D1). Read `App.iv.chat` to see what was pushed, but judge visibility from `.chat` innerText.
- Data checks: parse `docs/data` CSVs independently (files have CRLF; a header key can end in `\r`). Adjusted pay = Math.round(median / 1.12317).
- To test missing data, copy `site/` to /tmp, blank CSV cells, serve on another port. Never edit the real site.
- On a 360 px viewport the skill panel and occupation drawer are full-screen; click Close before using the tabs.
- Search hits for "secret" are the word "Secretaries" (occupation title), not a credential.
