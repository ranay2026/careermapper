# Career Record

One record per profile. Stored in the browser under that profile; the user can download and reload it as JSON. See `profiles.md`.

```json
{
  "version": 1,
  "profile": { "id": "p-xxxxxxxx", "name": "", "created": "YYYY-MM-DD", "sample": false },
  "updated": "YYYY-MM-DD",
  "reason_for_visit": "",
  "resume_text": "",
  "jobs": [
    {
      "id": "job1",
      "employer": "",
      "title": "",
      "title_changes": "",
      "start": "YYYY-MM",
      "end": "YYYY-MM or present",
      "found_how": "",
      "why_taken": "",
      "duties": [],
      "accomplishments": [
        { "id": "ex1", "problem": "", "my_part": "", "tools": [], "result": "" }
      ],
      "org": "",
      "hired_vs_did": "",
      "work_products": "",
      "first_month": "", "team_climate": "", "learned_from": "", "proudest": "", "undersold": "",
      "lessons": "", "keep_drop": "", "benefits": "", "money_lessons": "", "took_with": "",
      "joy": "",
      "drain": "",
      "would_repeat": "",
      "how_ended": "",
      "earnings_start": null,
      "negotiated": null,
      "earnings_end": null,
      "reader_view": { "points_toward": "", "provable": "", "attention": "", "possible_confusion": "", "surprise": "", "resume_hides": "" },
      "mode": "full or quick",
      "confirmed": false
    }
  ],
  "skills": [
    { "name": "", "type": "skill", "level": 0, "context": "", "independence": "", "last_used": null, "energy": "not asked", "confirmed": false,
      "evidence": [ { "example_id": "ex1", "job_id": "job1", "quote": "", "rejected": false } ] }
  ],
  "training": [],
  "goals": { "two_years": "", "priorities": [], "limits": [], "metros": [], "timing": "", "level": "", "environment": "", "dealbreakers": "", "money": "", "origin_story": "", "patterns": "" },
  "parking_lot": [],
  "paths": [
    { "soc": "", "title": "", "why": "", "trade_offs": "", "user_response": "yes, no or none", "chosen": false }
  ],
  "activity": [
    { "date": "YYYY-MM-DD", "action": "Confirmed job: Front desk associate" }
  ]
}
```

## Rules
- Earnings fields stay `null` unless the user gives them. Record whether a figure is hourly or yearly.
- Anything marked `thin` keeps that word in the text field.
- Agents propose changes; the user approves them.
- Every skill keeps one `evidence` entry per separate example or resume line, with the user's words. A resume line has an empty `example_id`. Needed from version A so the skills report can be built on it.
- A rejected entry stays marked `rejected` so the tag is not proposed again.
- Loading a file checks `version` and rejects text that is not valid JSON.
- One record per profile. `profile.id` is made by code and never shown for editing; `profile.name` is a display name only.
- `activity` is a short log written by code for key events only: profile created, job confirmed, skill tag rejected or restored, path marked yes or no, path chosen, file loaded. Newest first, capped at 50 entries.

## LinkedIn guide statuses (Dec 13, optional)
`linkedin`: array of `{ "card": "<card id>", "status": "todo" | "done" | "skip" }`. A missing card counts as to do. Unknown card ids or statuses are dropped on load. Set only by the user pressing To do, Done or Skip on the LinkedIn tab; it never changes skills, jobs or evidence. Version stays 1.
