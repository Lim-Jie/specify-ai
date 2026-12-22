-- AlterTable
ALTER TABLE "usage_settings" ADD COLUMN     "costLimitUsd" DOUBLE PRECISION,
ADD COLUMN     "inputTokenLimit" BIGINT,
ADD COLUMN     "outputTokenLimit" BIGINT,
ALTER COLUMN "billingStartsAt" DROP NOT NULL;
