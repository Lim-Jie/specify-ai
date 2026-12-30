-- AlterTable
ALTER TABLE "trello_installation" ADD COLUMN     "apiKey" TEXT,
ADD COLUMN     "connectionMethod" TEXT NOT NULL DEFAULT 'oauth';

-- AlterTable
ALTER TABLE "project_trello_link" ADD COLUMN     "watchedSince" TIMESTAMP(3);
