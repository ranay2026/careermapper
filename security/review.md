# Security review, Dec 12 2026
No API keys, .env, or model calls. Browser-only storage; no outbound requests. Text rendered with textContent; JSON import validated and size-capped; resume text stripped of emails, phones and street addresses (best effort).
Fixed: added Content-Security-Policy and basic headers in netlify.toml.
For the owner to decide: the first commit carries the owner's GitHub email (cannot be removed without rewriting history); the Resources page links to the repo.
Minor: site/tests/core.test.js is published; harmless.
