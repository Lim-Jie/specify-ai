-- AlterTable
ALTER TABLE "linear_installation" ADD COLUMN     "connectedWith" TEXT NOT NULL DEFAULT 'oauth',
ADD COLUMN     "issueChecksPausedUntil" TIMESTAMP(3),
ADD COLUMN     "issuesSeenUntil" TIMESTAMP(3),
ADD COLUMN     "keyOwnerName" TEXT;
