---
name: orchestration-protocol
description: How the orchestrator sequences the build and fix rounds, and what it reports.
---

# Orchestration protocol

Order: product-manager -> (ux-designer || data-modeler) -> (front-end-developer || back-end-developer) -> qa-tester -> security-reviewer -> devops.

After each step record one line in `status.md`: agent, what it produced, pass or fail. Fix rounds: give the owner only the failed test IDs and the QA reproduction steps; re-run only those tests; add no features. If the same test fails twice, stop and report instead of looping.
Final report: done, failed, left, and anything the person must do (connect Netlify).
