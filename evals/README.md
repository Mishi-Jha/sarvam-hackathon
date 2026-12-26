# Hinglish eval

`npm run eval` sends every sentence in `hinglish.json` to Sarvam 105B and scores the
tools it picks and the dates the app works out. Try the format first with
`npm run eval -- evals/example.json`.

```json
{
  "id": "1",
  "now": "2026-12-26T10:00:00+05:30",
  "input": "Kal subah mummy ko call karna hai",
  "expect": { "calls": [{ "tool": "create_task", "due": "2026-12-27T09:00" }] }
}
```

- `now` is the pretend current time, so results do not change from day to day.
- `due` is IST: `YYYY-MM-DD`, or `YYYY-MM-DDTHH:mm` if a time was said. Use `null` for
  "must have no date" and `"ask"` for "the app must ask which date". Leave it out to skip the check.
- `tasks` (optional) lists titles the user already has, for sentences like "gift wala kaam ho gaya".
- Use `"expect": { "ask": true }` when the app should ask instead of acting.
- Write sentences in both Roman and Devanagari. Saaras `codemix` returns Hindi words in Devanagari.

## Rules the expected answers must follow

- One `create_task` per task. Something new with a time, including "yaad dilana", is only a
  `create_task`. `set_reminder` is for a task that already exists.
- `subah` 09:00, `dopahar` 14:00, `shaam` 18:00, `raat` 21:00.
- A bare hour: 8 to 11 is morning, 12 to 7 is afternoon or evening. If that has passed today, the
  evening is used ("aaj 9 baje" said at 10:00 means 21:00).
- `raat 12 baje` is midnight at the end of that day, so its date is the next day.
- A weekday is the next one after today. "Agle" means that day in the next Monday-to-Sunday week.
- "Friday se pehle" is Thursday; "Friday tak" is Friday. "Mahine ke end tak" is the last day of the month.
- A repeating task is one `create_task`, due the first time it comes round: "roz subah 10 baje" is the next 10:00.
- A doubtful time ("shayad 5 baje") makes the app ask. So does "usko phone karna hai" with no name, and
  "wo kal wala kaam ho gaya" when no task on the list matches.
- A date or time that has clearly passed, or a vague one ("jaldi"), makes the app ask.

## Scoring

- **Tool accuracy**: sentences where the set of tools is exactly right. Extra or missing calls fail.
- **Date accuracy**: expected dates matched by a call to the right tool. Titles are not scored.
- API errors are reported separately and make the command fail.
