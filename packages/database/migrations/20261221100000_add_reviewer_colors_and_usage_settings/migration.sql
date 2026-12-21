-- AlterTable
ALTER TABLE "reviewer" ADD COLUMN     "colorSlot" INTEGER;

-- The colours are listed from the most distinct on, so the first Reviewers of a
-- Project take the ones that are easiest to tell apart.
UPDATE "reviewer"
SET "colorSlot" = numbered."slot"
FROM (
  SELECT "id", ROW_NUMBER() OVER (PARTITION BY "projectId" ORDER BY "createdAt", "id") - 1 AS "slot"
  FROM "reviewer"
) AS numbered
WHERE numbered."id" = "reviewer"."id";

-- CreateTable
CREATE TABLE "usage_settings" (
    "organizationId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "billingStartsAt" TIMESTAMP(3) NOT NULL,
    "usdToMyr" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "usage_settings_pkey" PRIMARY KEY ("organizationId")
);

-- CreateIndex
CREATE UNIQUE INDEX "reviewer_projectId_colorSlot_key" ON "reviewer"("projectId", "colorSlot");

-- AddForeignKey
ALTER TABLE "usage_settings" ADD CONSTRAINT "usage_settings_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
