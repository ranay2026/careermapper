# front-end-developer notes

Site folder is site/. Load CSVs at runtime. Keyboard-accessible bubbles; table view of the map.

## Build notes (Dec 12)
- Files: site/index.html, css/style.css, js/core.js (CM, back end), js/app.js (shell, picker, home, interview, resources), js/screens.js (My Record, Skills Map, Paths).
- DOM is built with a `h()` helper using textContent only; no innerHTML anywhere.
- Test with playwright at /opt/node-tools/node_modules/playwright and /usr/bin/google-chrome (--no-sandbox) against `python3 -m http.server` in site/.
- Grid children need `min-width:0` or the SVG/table card overflows at 360 px. Long nowrap tags need a wrap class.
- Interview position is derived from the record (unconfirmed job, unanswered questions); only chat, tries and drafts are in memory.
