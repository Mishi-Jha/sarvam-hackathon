# KaamAI

A mobile-first web app that turns what you say in Hindi, Hinglish or English into a plan,
acts once you approve it, and follows up when you ignore it.

Built for the Sarvam Year-End Hackathon (track: Stop Procrastinating).

- **Demo:** https://kaamai-app.vercel.app
- **Video:** [watch the demo](https://kaamai-app.vercel.app/demo.mp4) (1 min 44 s, with sound and captions)

[<img src="docs/screenshots/video.png" alt="Play the KaamAI demo video" width="240">](https://kaamai-app.vercel.app/demo.mp4)

The video is a recording of the live app, driven by a script. Ishita's voice is the app's own, the user's spoken lines,
including the opening, are a Sarvam voice, and waits, pauses and one of her lines are shortened. Demo mode moves the days forward.

| Say it, check the plan | Or snap a notice | Ignore it, and the app goes grey | Get a smaller step | Do it together | Pay with your approval | Look back at your week |
|---|---|---|---|---|---|---|
| ![A plan with two tasks to approve](docs/screenshots/plan.png) | ![Three tasks with dates read from a photo of a college notice](docs/screenshots/photo.png) | ![The grey app asking what is stopping you](docs/screenshots/ignored.png) | ![A 5 minute version of the ignored task](docs/screenshots/change.png) | ![A five minute session with Ishita](docs/screenshots/together.png) | ![A payment showing the payee, UPI ID and amount](docs/screenshots/payment.png) | ![The weekly recap: boredom was the most common reason](docs/screenshots/recap.png) |

## The problem

To-do apps are easy to ignore. A missed reminder just disappears, and nobody asks why. KaamAI is
designed to notice, ask what is blocking you, and change the task to fit the answer.

## What happens when you ignore a task

1. **30 minutes after the reminder:** its card fades.
2. **60 minutes:** the whole app loses its colour, and a voice asks what is stopping you.
3. **You answer by voice, text or a tap:** Sarvam 105B picks the reason, and KaamAI suggests a change:

| Reason | Suggestion |
|---|---|
| Boring | The same task for just 5 minutes |
| Confused | One tiny first step |
| No time | A 10 minute version at 9 pm, or the time you name |
| Nervous | A drafted message to send now, from your own app, and a check-in 30 minutes later |
| Other | Asks if it still matters, then moves it or drops it |

4. **Ishita asks "Iske baad kya milega?"** You pick a treat for the small step: chai, one reel, a walk or your own. When
   you finish, she reminds you to take it.
5. **Skipped for 2 days:** no grey and no question. Ishita says "Koi baat nahi" and offers a fresh start: five
   minutes now, tomorrow at 9, or dropping the task.

Nothing changes until you approve. The original task stays on the list with a later reminder, so finishing
the small step does not hide the real work. The timing and all five rules are in one file:
[lib/escalation/rules.ts](lib/escalation/rules.ts).

**It ties tasks to your day.** When you add a task or move an ignored one, Ishita asks what you'll do it right after. "Chai ke baad,
assignment kholna" then shows on the task and in its reminder: [lib/habits/habits.ts](lib/habits/habits.ts).

**It learns.** Each reason is saved. The third time you say "boring", Ishita points it out and suggests another
time of day, based on when your reminders get ignored and when you finish things:
[lib/escalation/pattern.ts](lib/escalation/pattern.ts).

**It looks back with you.** On Sundays, or any time in the My Week tab, Ishita tells you what stopped you most in the
last 7 days, what worked, and one thing to try next. It is counted from what you did, in code, so nothing is made up:
[lib/recap/recap.ts](lib/recap/recap.ts).

**It helps while you work.** "Let's do 5 minutes together" starts a short session on any task. Ishita starts with
you, checks in by voice halfway, then asks how it went: [components/focus-screen.tsx](components/focus-screen.tsx).

**It finds you when the app is closed.** Turn on notifications to get each reminder, plus one follow-up if you
ignore it for an hour. "Done" and "In 1 hour" work from the notification itself.

**See it in a minute:** tap "See how it works" on an empty Today page. It is the real app with a sample task and a guide on
top, and it cleans up after itself: [lib/tour/service.ts](lib/tour/service.ts). To do it by hand, add a task for tomorrow, turn on Demo mode in Settings, tap "Next reminder", then
"+30 min" twice. Demo mode moves only your session's clock, and a bar shows it is on.

## Why it works

These features are inspired by research. KaamAI itself has not been tested in a study.

- **Say what's stopping you, take a small step, pick a treat:** in a [UC Santa Barbara trial with 1,035 people](https://pmc.ncbi.nlm.nih.gov/articles/PMC12533354),
  a short exercise with these three parts improved mood and made people rate themselves likelier to act soon. The team says [early, unpublished results](https://www.universityofcalifornia.edu/news/two-minute-fix-procrastination)
  suggest the reward adds more than a smaller step alone.
- **"Chai ke baad, assignment kholna":** across [94 tests](https://kops.uni-konstanz.de/entities/publication/2e749bfb-8533-437c-8203-7e788c910c5f), if-then plans like this had a
  medium-to-large effect on reaching goals (Gollwitzer and Sheeran, 2006).
- **"Koi baat nahi", then a fresh start:** students who put off a lot, but forgave themselves for it, reported [less delay before their next exam](https://doi.org/10.1016/j.paid.2010.01.029)
  (Wohl, Pychyl and Bennett, 2010). That study shows a link, not a cause.

## Things you do every day

Say "roz subah paani peena hai", "har Monday gym" or "har mahine 5 tareekh ko rent". When you tick one off, the next one
appears. Days you miss don't pile up, and "gym cancel kar do" ends it. The dates are worked out in code:
[lib/dates/repeat.ts](lib/dates/repeat.ts).

## Snap a notice, get the deadlines

Tap the camera and photograph a college notice, an assignment sheet or a bill, in Hindi or English.

1. Sarvam Vision reads the page through Document AI's Extract, and fills in what you have to do, the amount and the
   date exactly as printed: [lib/photo/page.ts](lib/photo/page.ts).
2. [lib/photo/plan.ts](lib/photo/plan.ts) works out the date in code. A deadline that has passed is left without a date,
   and a page that says only "Monday" gets a note asking you to check it.
3. You see the usual plan, change anything, and approve it. Nothing is saved before that.

A page can only suggest tasks. Text on it can't start a payment or change your list, even if it says so.

## Paying someone

Say "Rahul ko 500 rupaye bhej do". KaamAI never moves money:

1. The UPI ID comes from a contact you typed in. The model sees only contact names, and
   [lib/upi/upi.ts](lib/upi/upi.ts) matches the name in code. If the match is unsure, KaamAI asks.
2. You see the payee, UPI ID and amount, and approve them.
3. KaamAI opens a `upi://pay` link in your UPI app, where you confirm with your PIN.
4. KaamAI asks if the payment went through, and keeps asking until you answer. It never assumes success.

## The message you're scared to send

Say "darr lag raha hai, sir gussa ho jayenge" and Sarvam 105B drafts the message. You edit it, approve it and send
it from WhatsApp or any other app. KaamAI never sends anything, and counts it as sent only when you say so.

## Where Sarvam is used

| Product | Job | Code | Status |
|---|---|---|---|
| Sarvam 105B (`sarvam-105b`) | Splits messages into tasks, picks tools, works out why a task is ignored, and drafts the message you're avoiding | [lib/sarvam/chat.ts](lib/sarvam/chat.ts) | Working |
| Saaras (`saaras:v4`, `codemix`) | Turns recordings into text, keeping English words in English | [lib/sarvam/speech.ts](lib/sarvam/speech.ts) | Working |
| Bulbul (`bulbul:v4-flash`) | Speaks replies, reminders, the "what's stopping you?" question, the 5-minute session and the weekly recap | [lib/sarvam/speech.ts](lib/sarvam/speech.ts) | Working |
| Transliterate | Respells a Hinglish reply in Devanagari, so Bulbul pronounces it like Hindi | [lib/sarvam/speech.ts](lib/sarvam/speech.ts) | Working |
| Mayura (`mayura:v1`, `code-mixed`) | Turns English text, such as reminders, into everyday Hindi when the user picks the Hindi voice | [lib/sarvam/speech.ts](lib/sarvam/speech.ts) | Working |
| Document AI, Extract (`sarvam-vision-v1`) | Reads a photo of a notice, assignment or bill into tasks, amounts and printed dates | [lib/sarvam/documents.ts](lib/sarvam/documents.ts) | Working |

## How understanding works

1. [lib/agent/understand.ts](lib/agent/understand.ts) sends the message and tool list to Sarvam 105B.
2. Every tool call is checked against its zod schema in [lib/tools/registry.ts](lib/tools/registry.ts).
   Invalid calls get one retry, then the user is asked.
3. The model only reports the time words it heard. [lib/dates/resolve.ts](lib/dates/resolve.ts)
   works out the date in IST, and asks when "kal" or "parso" is unclear.

## Architecture

```
message -> understand -> clarify (pause: ask the user) -> back to understand
                      -> approve (pause: show the plan) -> act -> reply
                      -> act, when nothing needs approval, such as listing tasks

photo -> Sarvam Vision -> readPage -> the same approve and act steps

"what's stopping you?" answer -> diagnose -> the same clarify, approve and act steps
```

- [lib/agent/graph.ts](lib/agent/graph.ts) is a LangGraph.js graph. Both pauses are LangGraph interrupts saved
  in Postgres, so a plan survives a server restart.
- [lib/agent/plan.ts](lib/agent/plan.ts) matches "bijli wala kaam" to a real task, and writes the questions.
- [lib/escalation/diagnose.ts](lib/escalation/diagnose.ts) asks the model only for the reason, a small step
  and, if it helps, a message.
  [lib/escalation/propose.ts](lib/escalation/propose.ts) turns that into a plan using the rules, in code.
- [lib/runs/service.ts](lib/runs/service.ts) starts and resumes runs. Each run is claimed once, so a double tap
  cannot save tasks twice. Every run and tool result is logged in Postgres.
- [lib/dates/reminder.ts](lib/dates/reminder.ts) picks the reminder time: the time you said, else 9:00, or 18:00
  for a deadline ("Friday tak").
- [components/sky.tsx](components/sky.tsx) draws the header: the sky over India at this hour, with a sun or moon that
  listens, thinks, talks, worries about an ignored task and cheers when you finish one.
- [lib/push/reminders.ts](lib/push/reminders.ts) queues each reminder in Vercel Queues with a delay, and checks the
  task again before showing it, so a finished or moved task stays quiet. The push keys are made on first use.
- Ishita answers in the language you use: Hindi, Hinglish or English. [lib/language/detect.ts](lib/language/detect.ts)
  works out which, and [lib/language/phrases.ts](lib/language/phrases.ts) holds the lines the app writes itself. Buttons,
  reminders and My Week are in English, and Settings picks whether those are spoken in English or Hindi.
- Recordings are sent to Sarvam and not stored. The speech routes only read out saved replies, so nobody can
  use them as a free voice API. Lines that never change play a recording made once with Bulbul: [lib/voice/saved.ts](lib/voice/saved.ts).
- Photos are made smaller in the browser, which also removes hidden data such as the location. KaamAI doesn't store
  them, but Sarvam may keep them for up to 45 days, and the app says so before the first one.
- There are no accounts. Each browser gets a random session id in an httpOnly cookie, and daily limits on model,
  voice and photo calls protect the shared credits. If a limit is reached during the tour, it goes on in text with a
  saved example answer, and says so.

Stack: Next.js, TypeScript, Tailwind, Postgres, Prisma, LangGraph.js.

## Setup

Needs Node 20.19+, 22.12+ or 24+, and Docker for the local database.

```bash
npm install
cp .env.example .env    # then add your SARVAM_API_KEY
npm run db:up
npm run db:setup        # creates the tables
npm run dev
```

| Command | What it does |
|---|---|
| `npm run eval` | Tool and date accuracy on [evals/hinglish.json](evals/hinglish.json). See [evals/README.md](evals/README.md) |
| `npm test` | Unit tests |
| `npm run voice:save` | Records any fixed line that has no recording yet, using Sarvam credits |
| `npm run typecheck`, `npm run lint` | Static checks |

## Deploy

The app runs on Vercel with a Neon Postgres database, both in Singapore, the closest region they share to India.

1. Import the repository in Vercel and add `SARVAM_API_KEY`.
2. In the project's Storage tab, create a Neon database in Singapore and connect it. This sets `DATABASE_URL`
   and `DATABASE_URL_UNPOOLED`.
3. Redeploy. [vercel.json](vercel.json) updates the tables before each build.

## Limitations

- Notifications need your permission, and are tested in Chrome on a computer. iPhones allow them only after you add
  KaamAI to the Home Screen, which is not tested yet. On a local copy they are sent only in demo mode, because the
  queue runs on Vercel.
- Ishita speaks only while the app is open. A browser may block her voice until you have tapped the page once.
- Keep the screen on during a 5-minute session. The app asks the phone to do that, but if it locks, the halfway
  check-in is silent.
- While the app is grey, what you say on the Today page is taken as the answer about that task. To add
  a task instead, go to the Tasks page.
- A UPI app may refuse a link that pays a personal UPI ID. The payment card has "Copy UPI ID" for that. On a
  computer the link usually opens nothing.
- KaamAI cannot see your bank, so a payment is marked as paid only on your word.
- Tasks repeat daily, weekly on days you name, or monthly. Anything else, such as every 2 days, is saved once and the plan
  says so. A task you already have can't be made to repeat; add it again.
- Clearing cookies loses the task list, because there are no accounts.
- The model is not perfect. On the 20 test sentences, the last five runs missed 2 out of 100.
- Tested in Chrome, and without voice in Safari's engine. The mic and voice are not tested on an iPhone yet.
- The treat and "right after chai" are taps, not voice. The reminder still comes at a clock time, because KaamAI can't
  know when you had your chai.
- One photo at a time, and no PDFs yet. Tested on clean and slightly tilted sample pages, not on real handwriting or
  crumpled paper, so check the dates before you approve.
- The weekly recap can't know why something worked. It counts what you finished after each suggestion. One whose
  reminder has not come yet shows as "waiting".
- "Next month", "weekend" and other vague dates make the app ask instead of guessing.
