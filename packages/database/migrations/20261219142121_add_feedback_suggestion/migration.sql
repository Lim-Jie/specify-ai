-- AlterTable
ALTER TABLE "feedback" ADD COLUMN     "screenshotAfterId" TEXT,
ADD COLUMN     "suggestedChanges" JSONB;

-- AddForeignKey
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_screenshotAfterId_fkey" FOREIGN KEY ("screenshotAfterId") REFERENCES "assets"("id") ON DELETE SET NULL ON UPDATE CASCADE;
