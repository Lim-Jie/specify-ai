-- CreateTable
CREATE TABLE "feedback_link" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "feedbackId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "itemKey" TEXT NOT NULL,
    "url" TEXT NOT NULL,

    CONSTRAINT "feedback_link_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "feedback_link_feedbackId_provider_itemKey_key" ON "feedback_link"("feedbackId", "provider", "itemKey");

-- AddForeignKey
ALTER TABLE "feedback_link" ADD CONSTRAINT "feedback_link_feedbackId_fkey" FOREIGN KEY ("feedbackId") REFERENCES "feedback"("id") ON DELETE CASCADE ON UPDATE CASCADE;
