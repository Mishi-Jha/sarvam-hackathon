-- AlterTable
ALTER TABLE "Task" ADD COLUMN     "repeat" TEXT,
ADD COLUMN     "repeatOf" UUID;

-- CreateIndex
CREATE UNIQUE INDEX "Task_repeatOf_key" ON "Task"("repeatOf");

