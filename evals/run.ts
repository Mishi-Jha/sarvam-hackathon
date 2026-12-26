import "dotenv/config";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { understand, type Chat } from "@/lib/agent/understand";
import { detectLanguage } from "@/lib/language/detect";
import { CHAT_MODEL, chatWithTools } from "@/lib/sarvam/chat";
import { casesSchema, describeExpected, score, type EvalCase, type Score } from "./score";

const CONCURRENCY = 8;
// Pay-as-you-go allows 60 chat requests a minute. Start with a burst, then refill slowly.
const BURST = 45;
const REFILL_MS = 1300;

let nextFree = Date.now() - BURST * REFILL_MS;
async function rateLimit() {
  const now = Date.now();
  nextFree = Math.max(nextFree, now - BURST * REFILL_MS) + REFILL_MS;
  if (nextFree > now) await new Promise((r) => setTimeout(r, nextFree - now));
}

const chat: Chat = async (messages, tools) => {
  await rateLimit();
  return chatWithTools(messages, tools);
};

type Row = { test: EvalCase; score?: Score; retried?: boolean; error?: string; ms: number };

async function runCase(test: EvalCase): Promise<Row> {
  const start = Date.now();
  try {
    const result = await understand({
      turns: [{ role: "user", content: test.input }],
      now: new Date(test.now),
      tasks: test.tasks,
      language: detectLanguage(test.input),
      chat,
    });
    return { test, score: score(test, result), retried: result.retried, ms: Date.now() - start };
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode;
    const message = status ? `Sarvam returned HTTP ${status}` : (error as Error).message;
    return { test, error: message, ms: Date.now() - start };
  }
}

const percent = (ok: number, total: number) =>
  total ? `${((100 * ok) / total).toFixed(1)}% (${ok}/${total})` : "n/a";

async function main() {
  const file = process.argv[2] ?? "evals/hinglish.json";
  const parsed = casesSchema.safeParse(JSON.parse(await readFile(file, "utf8")));
  if (!parsed.success) {
    for (const issue of parsed.error.issues) console.error(`${file} ${issue.path.join(".")}: ${issue.message}`);
    process.exitCode = 1;
    return;
  }
  const cases = parsed.data;
  if (!cases.length) {
    console.log(`${file} has no sentences yet. See evals/README.md for the format.`);
    return;
  }
  if (!process.env.SARVAM_API_KEY) {
    console.error("SARVAM_API_KEY is missing. Copy .env.example to .env and add it.");
    process.exitCode = 1;
    return;
  }

  console.log(`Running ${cases.length} sentences through ${CHAT_MODEL}...\n`);
  const rows: Row[] = new Array(cases.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (next < cases.length) {
        const i = next++;
        rows[i] = await runCase(cases[i]);
      }
    }),
  );

  for (const { test, score: s, error } of rows) {
    if (s?.toolsOk && s.datesOk === s.datesTotal) continue;
    console.log(`${error ? "ERROR" : "FAIL"} ${test.id}: ${test.input}`);
    console.log(`  expected: ${describeExpected(test)}`);
    console.log(`  got:      ${error ?? s?.actual}\n`);
  }

  const done = rows.filter((r) => r.score);
  const sum = (f: (s: Score) => number) => done.reduce((n, r) => n + f(r.score!), 0);
  const errors = rows.length - done.length;
  const times = done.map((r) => r.ms).sort((a, b) => a - b);

  console.log(`Tool accuracy: ${percent(sum((s) => Number(s.toolsOk)), done.length)}`);
  console.log(`Date accuracy: ${percent(sum((s) => s.datesOk), sum((s) => s.datesTotal))}`);
  console.log(`Needed a retry: ${done.filter((r) => r.retried).length}`);
  if (times.length) console.log(`Median time: ${(times[Math.floor(times.length / 2)] / 1000).toFixed(1)}s (includes rate-limit waits)`);
  if (errors) {
    console.log(`API errors: ${errors}. These are NOT in the accuracy figures; rerun before quoting them.`);
    process.exitCode = 1;
  }

  await mkdir("evals/results", { recursive: true });
  const out = `evals/results/${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
  await writeFile(out, JSON.stringify({ model: CHAT_MODEL, file, rows }, null, 2));
  console.log(`Details: ${out}`);
}

void main();
