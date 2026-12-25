# DOIT

A mobile-first web app that turns what you say in Hindi, Hinglish or English into a plan,
acts once you approve it, and follows up when you ignore it.

Built for the Sarvam Year-End Hackathon (track: Stop Procrastinating).

**Status:** Phase 0 of 5. The scaffold, language understanding and eval exist. There is no usable app yet.

- Demo: not deployed yet
- Video: not recorded yet
- Screenshots: to be added with the first screens

## The problem

To-do apps are easy to ignore. A missed reminder just disappears, and nobody asks why. DOIT is
designed to notice, ask what is blocking you, and change the task to fit the answer.

## Where Sarvam is used

| Product | Job | Code | Status |
|---|---|---|---|
| Sarvam 105B (`sarvam-105b`) | Splits messages into tasks and picks tools | [lib/sarvam/chat.ts](lib/sarvam/chat.ts) | Written, eval pending |
| Saaras (`saaras:v4`) | Code-mixed speech to text | | Phase 2 |
| Bulbul (`bulbul:v4-flash`) | Spoken replies | | Phase 2 |

## How understanding works

1. [lib/agent/understand.ts](lib/agent/understand.ts) sends the message and tool list to Sarvam 105B.
2. Every tool call is checked against its zod schema in [lib/tools/registry.ts](lib/tools/registry.ts).
   Invalid calls get one retry, then the user is asked.
3. The model only reports the time words it heard. [lib/dates/resolve.ts](lib/dates/resolve.ts)
   works out the date in IST, and asks when "kal" or "parso" is unclear.

Stack: Next.js, TypeScript, Tailwind, Postgres, Prisma. LangGraph.js arrives with the approval flow in Phase 1.

## Setup

Needs Node 20.19+, 22.12+ or 24+, and Docker for the local database.

```bash
npm install
cp .env.example .env    # then add your SARVAM_API_KEY
npm run db:up
npm run dev
```

| Command | What it does |
|---|---|
| `npm run eval` | Tool and date accuracy on [evals/hinglish.json](evals/hinglish.json). See [evals/README.md](evals/README.md) |
| `npm test` | Unit tests |
| `npm run typecheck`, `npm run lint` | Static checks |

## Limitations

- Tools are defined but do not run yet.
- "Next month", "weekend" and other vague dates make the app ask instead of guessing.
