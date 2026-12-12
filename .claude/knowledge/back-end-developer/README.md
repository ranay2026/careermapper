# back-end-developer notes

No server. Storage keys: cm.profiles (index), cm.profile.<id>, cm.active. Activity log capped at 50, newest first.
- core.js in site/js; tests: node site/tests/core.test.js; api in design/api.md. Functions return new records (no mutation), {ok,error}. Gap only via markGap.
