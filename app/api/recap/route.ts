import { weeklyRecap } from "@/lib/recap/service";
import { respond } from "@/lib/runs/http";
import { ensureSession } from "@/lib/session";

export function GET() {
  return respond(async () => Response.json(await weeklyRecap(await ensureSession())));
}
