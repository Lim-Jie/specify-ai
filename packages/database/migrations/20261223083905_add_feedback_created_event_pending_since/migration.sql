-- AlterTable
ALTER TABLE "feedback" ADD COLUMN     "createdEventPendingSince" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "feedback_createdEventPendingSince_idx" ON "feedback"("createdEventPendingSince");
