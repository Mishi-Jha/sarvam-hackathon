-- AlterTable
ALTER TABLE "AgentRun" ADD COLUMN     "blockedTaskId" UUID,
ADD COLUMN     "reason" TEXT;

