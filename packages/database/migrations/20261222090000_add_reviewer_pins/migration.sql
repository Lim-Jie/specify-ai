-- AlterTable
ALTER TABLE "reviewer" ADD COLUMN     "pinEncrypted" TEXT,
ADD COLUMN     "pinHash" TEXT;

-- CreateTable
CREATE TABLE "reviewer_browser" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewerId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,

    CONSTRAINT "reviewer_browser_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "reviewer_browser_tokenHash_key" ON "reviewer_browser"("tokenHash");

-- CreateIndex
CREATE INDEX "reviewer_browser_reviewerId_idx" ON "reviewer_browser"("reviewerId");

-- CreateIndex
CREATE UNIQUE INDEX "reviewer_projectId_pinHash_key" ON "reviewer"("projectId", "pinHash");

-- AddForeignKey
ALTER TABLE "reviewer_browser" ADD CONSTRAINT "reviewer_browser_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "reviewer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
