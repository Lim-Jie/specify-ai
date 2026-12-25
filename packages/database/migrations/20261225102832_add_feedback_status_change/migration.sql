-- CreateTable
CREATE TABLE "feedback_status_change" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "feedbackId" TEXT NOT NULL,
    "previousStatus" TEXT NOT NULL,
    "newStatus" TEXT NOT NULL,
    "actorKind" TEXT NOT NULL,
    "origin" TEXT,
    "actorUserId" TEXT,

    CONSTRAINT "feedback_status_change_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "feedback_status_change_feedbackId_createdAt_idx" ON "feedback_status_change"("feedbackId", "createdAt");

-- CreateIndex
CREATE INDEX "feedback_status_change_actorUserId_idx" ON "feedback_status_change"("actorUserId");

-- AddForeignKey
ALTER TABLE "feedback_status_change" ADD CONSTRAINT "feedback_status_change_feedbackId_fkey" FOREIGN KEY ("feedbackId") REFERENCES "feedback"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feedback_status_change" ADD CONSTRAINT "feedback_status_change_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
