/*
  Warnings:

  - You are about to drop the column `claudeTokenCiphertext` on the `voice_settings` table. All the data in the column will be lost.
  - You are about to drop the column `claudeTokenLastFour` on the `voice_settings` table. All the data in the column will be lost.
  - You are about to drop the column `claudeTokenSetAt` on the `voice_settings` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "voice_settings" DROP COLUMN "claudeTokenCiphertext",
DROP COLUMN "claudeTokenLastFour",
DROP COLUMN "claudeTokenSetAt";

-- The stored limit belonged to the removed token's subscription, and a reached
-- one would hold every turn back until it resets.
UPDATE "voice_settings" SET "planUsage" = NULL, "planUsageAt" = NULL;

-- CreateTable
CREATE TABLE "anthropic_api_key" (
    "organizationId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "ciphertext" TEXT NOT NULL,
    "lastFour" TEXT NOT NULL,

    CONSTRAINT "anthropic_api_key_pkey" PRIMARY KEY ("organizationId")
);

-- AddForeignKey
ALTER TABLE "anthropic_api_key" ADD CONSTRAINT "anthropic_api_key_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
