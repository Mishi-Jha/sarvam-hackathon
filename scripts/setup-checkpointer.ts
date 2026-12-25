import "dotenv/config";
import { PostgresSaver } from "@langchain/langgraph-checkpoint-postgres";
import { CHECKPOINT_SCHEMA } from "@/lib/agent/graph";

/** Creates the LangGraph tables in their own schema, away from Prisma's. Safe to run again. */
async function main() {
  const saver = PostgresSaver.fromConnString(process.env.DATABASE_URL!, { schema: CHECKPOINT_SCHEMA });
  await saver.setup();
  await saver.end();
  console.log("LangGraph checkpoint tables are ready.");
}

void main();
