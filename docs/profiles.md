# Profiles (version 1)

Local profiles, not accounts. They keep each person's information and actions separate on one browser, with no login, password, server or database.

## How it works
- **Picker:** the first screen lists profiles by name, newest activity first, with "New profile" and "Load from file". If there are no profiles, it goes straight to "New profile".
- **New profile:** asks for a display name only (for example "Jordan"). Code makes an id and an empty Career Record with the `profile` block filled in.
- **Active profile:** stored in the browser. Every screen shows "Profile: Jordan · Switch" (not "Signed in as", since there are no accounts). All reads and writes go to the active profile's record.
- **Switch:** returns to the picker. Nothing from the previous profile stays on screen.
- **Rename:** changes `profile.name` only.
- **Download:** saves that profile's full Career Record as `career-mapper-<name>-<date>.json`.
- **Load from file:** checks `version` and valid JSON. If the file's `profile.id` already exists, ask "Replace this profile or keep both?" (keep both makes a new id). A broken file shows a plain error and changes nothing.
- **Delete:** confirm step that names the profile; suggests downloading first. Removes only that profile.
- **Demo profiles:** "Load demo profiles" adds the three sample users from `sample-users/` as profiles marked *Sample*. "Reset demo profiles" restores them to their original state without touching other profiles.

## Storage
- One browser storage entry per profile (`cm.profile.<id>`) plus an index (`cm.profiles`: id, name, updated, sample) and the active id (`cm.active`).
- If browser storage is full or blocked (some private windows), show a plain message and suggest downloading the record.

## Privacy note (Home and picker)
"Profiles stay in this browser and are never sent anywhere. Anyone using this browser can open them, so on a shared computer, download your record and delete your profile when you're done."

## Not in version 1
Logins, passwords, email, sharing between devices or users, cloud sync. These are on the "what's next" list.
