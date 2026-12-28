import "dotenv/config";
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { speak, VOICE_LANGUAGES } from "@/lib/sarvam/speech";
import { FIXED_LINES, savedPath } from "@/lib/voice/saved";

/** Records the fixed lines that have no recording yet, and removes recordings of lines that changed. Uses Sarvam credits. */
async function main() {
  const folder = join("public", "voice", "saved");
  mkdirSync(folder, { recursive: true });
  const wanted = new Set<string>();
  for (const line of FIXED_LINES) {
    for (const voice of VOICE_LANGUAGES) {
      const name = basename(savedPath(line, voice));
      if (wanted.has(name)) continue;
      wanted.add(name);
      if (existsSync(join(folder, name))) continue;
      writeFileSync(join(folder, name), await speak(line.text, voice, line.written));
      console.log(name, voice, line.text);
    }
  }
  for (const name of readdirSync(folder)) if (!wanted.has(name)) rmSync(join(folder, name));
  console.log(`${wanted.size} recordings are ready.`);
}

void main();
