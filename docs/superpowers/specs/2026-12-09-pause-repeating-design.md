# Pause a repeating task until a date

**Why:** time away (vacations): stop a repeating task from showing up for a stretch, then have it come back on its usual schedule.

## Behaviour
- Repeating tab, row ⋯ menu: **Pause until…** opens the date picker (same proxy picker as "Pick a date…"; prompt fallback). Earliest pick is tomorrow.
- On pick, the task's next date (`dueDate` / `startDate`) jumps to the first date on or after the picked day that its repeat rule matches, counted from the current anchor, so the rhythm is kept (every-other-Monday stays on the same Mondays).
- Nothing shows in Today / Tomorrow / Next 3 days until then, because the upcoming copies are generated from that date.
- If the rule's stop date comes first, nothing changes and an alert says so. If the task is already next due on or after the picked day, nothing changes.

## Approaches
- **Jump the next date (picked):** no new field, so the Android app, which syncs the same records via Firebase, behaves the same with no changes. Trade-off: no explicit "paused" marker. The row just shows the later date.
- New `pausedUntil` field: explicit state and an Unpause option, but Android would ignore it and keep showing the task.
- Both: extra field only for a web label. Not worth the drift between the two apps.

## Non-goals
Pausing all tasks at once; entry points outside the Repeating tab; an Unpause / resume-early action. Without a stored pause there's no way to tell a paused task from one that's simply next due later, so a pause can only be pushed later, not pulled back.
