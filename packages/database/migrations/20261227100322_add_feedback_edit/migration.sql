-- CreateTable
CREATE TABLE "feedback_edit" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "feedbackId" TEXT NOT NULL,
    "editorUserId" TEXT,

    CONSTRAINT "feedback_edit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "feedback_edit_feedbackId_createdAt_idx" ON "feedback_edit"("feedbackId", "createdAt");

-- CreateIndex
CREATE INDEX "feedback_edit_editorUserId_idx" ON "feedback_edit"("editorUserId");

-- AddForeignKey
ALTER TABLE "feedback_edit" ADD CONSTRAINT "feedback_edit_feedbackId_fkey" FOREIGN KEY ("feedbackId") REFERENCES "feedback"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feedback_edit" ADD CONSTRAINT "feedback_edit_editorUserId_fkey" FOREIGN KEY ("editorUserId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
