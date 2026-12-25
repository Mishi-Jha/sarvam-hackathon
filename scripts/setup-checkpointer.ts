import "dotenv/config";
import { PostgresSaver } from "@langchain/langgraph-checkpoint-postgres";
import { CHECKPOINT_SCHEMA } from "@/lib/agent/graph";

/** Creates the LangGraph tables in their own schema, away from Prisma's. Safe to run again. */
async function main() {
  // Changing tables needs a direct connection, which Neon offers beside its pooled one.
  const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  const saver = PostgresSaver.fromConnString(url!, { schema: CHECKPOINT_SCHEMA });
  await saver.setup();
  await saver.end();
  console.log("LangGraph checkpoint tables are ready.");
}

void main();
