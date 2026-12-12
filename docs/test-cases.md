# Test cases (scaled-back version 1)

| ID | Input | Expected |
|---|---|---|
| T01 | Open the live Netlify URL in a private window | Home loads, no errors in the console |
| T02 | Start with no resume | Interview begins with the first job |
| T03 | Paste a sample resume | Job list drawn from it; asks about unlisted jobs |
| T04 | Answer "I just help people" | Asks for an example at most twice, then marks `thin` and moves on |
| T05 | Skip an earnings question | Field stays empty; not asked again for that job |
| T06 | Any interview step | One or two questions; no advice |
| T07 | Finish a job | Summary shown; user can edit before confirming |
| T08 | Skill named with no example | Level 0 or 1, never 2 or 3 |
| T09 | Download, clear, reload the record | Same jobs, skills and goals |
| T10 | Load a broken file | Plain error; current record kept |
| T11 | Same skill in two examples | Two evidence entries; bubble size 2 |
| T12 | One example repeats a word five times | Counts once |
| T13 | Skill on resume only | Smallest bubble, dashed, level 0 |
| T14 | Click a bubble | Quotes, jobs, energy and related skills match the record |
| T15 | "That's not right" on a quote | Map updates; undo works |
| T16 | Table view of the map | Same information as the map |
| T17 | Paths for a covered occupation and metro | Pay, adjusted pay and outlook match `data/`, with year and geography |
| T18 | Value missing in data | "Not available"; no estimate |
| T19 | Adjusted pay | Equals median / (RPP / 100), rounded the same way everywhere |
| T20 | Match counts | Shown, Partly, Gap and Not asked add up to the occupation's top 10 skills; no single percentage |
| T21 | Mark yes and no, choose a path | Saved in the record; shown on Home |
| T22 | Load each of the three sample profiles | Each reaches a chosen path |
| T23 | Phone-width screen | Interview, map and Paths usable |
| T24 | Search the repository and the live site's files for keys or personal details | None found |
| T25 | Resources page | Every data source has year and license; O*NET attribution present |
| T26 | Create two profiles; add a job and a skill to the first, then switch | Second profile shows none of the first's data on any tab |
| T27 | Switch back to the first profile, reload the page | First profile's data and chosen path are still there; it is still active |
| T28 | Download profile A, delete it, load the file | Profile A comes back with the same jobs, skills, evidence, paths and activity |
| T29 | Load a file whose profile already exists | Asks replace or keep both; both choices work |
| T30 | Delete a profile | Confirm step names it; other profiles unchanged |
| T31 | Load demo profiles, change one, then Reset demo profiles | Demo profiles restored; your own profiles untouched |
| T32 | Confirm a job, reject a skill tag, choose a path | Each appears in that profile's recent activity, newest first |
| T33 | Paths for any occupation | Growth and AI exposure match `ai-exposure-outlook.csv`; source and years shown |
| T34 | Occupation with growth above the all-occupations figure, and one below | Badge on the first only |
| T35 | Occupation missing from the BLS file | "Not available" for growth and exposure; no badge |
| T36 | Click a skill used by three occupations | Lists those three, the Growing count and their exposure levels |
| T37 | Search the app's text | AI exposure note present; the word "risk" not used for exposure |
| T38 | Paths AI use column | Every label matches `ai-labels.csv`; Data Scientists shows "Not enough data" |
| T39 | Tap Operations Research Analysts' label | Reason line and task list match `ai-task-detail.csv` for 15-2031 |
| T40 | Skill drill-down | Label counts match the labels of the occupations listing that skill |
| T41 | Any AI label or exposure on screen | Source note shown; no "risk", "safe" or "will be replaced" |

Stretch only: S01 follow-up button works with a key set; S02 button hidden with no key or on failure.
