-- AlterTable
ALTER TABLE "project_github_link" ALTER COLUMN "defaultLabels" SET DEFAULT ARRAY['specify']::TEXT[];

-- AlterTable
ALTER TABLE "project_jira_link" ALTER COLUMN "defaultLabels" SET DEFAULT ARRAY['specify']::TEXT[];
