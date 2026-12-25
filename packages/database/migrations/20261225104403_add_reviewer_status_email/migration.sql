-- AlterTable
ALTER TABLE "feedback_status_change" ADD COLUMN     "emailHandledAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "reviewer" ADD COLUMN     "email" TEXT,
ADD COLUMN     "emailConfirmedAt" TIMESTAMP(3),
ADD COLUMN     "emailUnsubscribedAt" TIMESTAMP(3),
ADD COLUMN     "isDeveloper" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "feedback_status_change_emailHandledAt_createdAt_idx" ON "feedback_status_change"("emailHandledAt", "createdAt");

-- The changes recorded before status emails existed are not news any more.
UPDATE "feedback_status_change" SET "emailHandledAt" = "createdAt" WHERE "emailHandledAt" IS NULL;
