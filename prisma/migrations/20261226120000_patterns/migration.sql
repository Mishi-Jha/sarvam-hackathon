-- AlterTable
ALTER TABLE "AgentRun" ADD COLUMN     "ignoredAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Task" ADD COLUMN     "doneAt" TIMESTAMP(3);

