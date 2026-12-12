---
name: agent-authoring
description: Create or change an agent file with valid frontmatter, a skill and a knowledge folder.
---

# Agent authoring

Frontmatter: `name`, `description` (when to delegate), `tools`, `model`, `skills`. The body is the system prompt: role, steps, limits. Create `.claude/skills/<skill>/SKILL.md` and `.claude/knowledge/<agent>/README.md`. Keep the team table in `CLAUDE.md` current.
