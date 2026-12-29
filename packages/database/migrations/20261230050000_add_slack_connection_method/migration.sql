-- AlterTable
ALTER TABLE "slack_installation" ADD COLUMN     "connectionMethod" TEXT NOT NULL DEFAULT 'oauth',
ADD COLUMN     "healthIssue" TEXT,
ADD COLUMN     "healthState" TEXT NOT NULL DEFAULT 'connected';
