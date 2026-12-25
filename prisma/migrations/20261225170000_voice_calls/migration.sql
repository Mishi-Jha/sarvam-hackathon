-- CreateEnum
CREATE TYPE "VoiceKind" AS ENUM ('listen', 'speak');

-- CreateTable
CREATE TABLE "VoiceCall" (
    "id" UUID NOT NULL,
    "sessionId" UUID NOT NULL,
    "kind" "VoiceKind" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VoiceCall_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "VoiceCall_sessionId_createdAt_idx" ON "VoiceCall"("sessionId", "createdAt");

-- CreateIndex
CREATE INDEX "VoiceCall_createdAt_idx" ON "VoiceCall"("createdAt");

-- AddForeignKey
ALTER TABLE "VoiceCall" ADD CONSTRAINT "VoiceCall_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "Session"("id") ON DELETE CASCADE ON UPDATE CASCADE;

