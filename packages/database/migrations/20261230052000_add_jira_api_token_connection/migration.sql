-- AlterTable
ALTER TABLE "jira_installation" ADD COLUMN     "accountEmail" TEXT,
ADD COLUMN     "connectionMethod" TEXT NOT NULL DEFAULT 'oauth',
ADD COLUMN     "issueChangesSince" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "nextIssueCheckAt" TIMESTAMP(3);
