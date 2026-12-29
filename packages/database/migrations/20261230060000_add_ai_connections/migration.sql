-- An Organization can keep a key for every AI provider, and subscriptions beside
-- them. The Claude keys it had stay where they are: the table is renamed, never
-- copied, so no row and no ciphertext changes.
ALTER TABLE "anthropic_api_key" RENAME TO "ai_connection";
ALTER TABLE "ai_connection" RENAME CONSTRAINT "anthropic_api_key_organizationId_fkey" TO "ai_connection_organizationId_fkey";
ALTER TABLE "ai_connection" DROP CONSTRAINT "anthropic_api_key_pkey";

ALTER TABLE "ai_connection" ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'api_key',
ADD COLUMN "provider" TEXT NOT NULL DEFAULT 'anthropic',
ADD COLUMN "baseUrl" TEXT,
ADD COLUMN "model" TEXT,
ALTER COLUMN "ciphertext" DROP NOT NULL,
ALTER COLUMN "lastFour" DROP NOT NULL;
-- The defaults only named the rows there were.
ALTER TABLE "ai_connection" ALTER COLUMN "kind" DROP DEFAULT,
ALTER COLUMN "provider" DROP DEFAULT;

ALTER TABLE "ai_connection" ADD CONSTRAINT "ai_connection_pkey" PRIMARY KEY ("organizationId", "kind", "provider");

-- AlterTable
ALTER TABLE "organization" ADD COLUMN     "aiConnectionInUse" TEXT;

-- AlterTable
ALTER TABLE "user" ADD COLUMN     "needsAssistantSetup" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "voice_settings" ADD COLUMN     "chatGptHostId" TEXT;

-- AlterTable
ALTER TABLE "voice_usage" ALTER COLUMN "apiEquivalentUsd" DROP NOT NULL;

-- CreateTable
CREATE TABLE "chatgpt_sign_in" (
    "organizationId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "clientId" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "email" TEXT,
    "accessToken" TEXT,
    "refreshToken" TEXT,
    "accessTokenExpiresAt" TIMESTAMP(3),
    "scopes" TEXT[],

    CONSTRAINT "chatgpt_sign_in_pkey" PRIMARY KEY ("organizationId")
);

-- CreateTable
CREATE TABLE "chatgpt_sign_in_attempt" (
    "stateHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "organizationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "nonce" TEXT NOT NULL,
    "codeVerifier" TEXT NOT NULL,
    "clientId" TEXT,
    "redirectUri" TEXT NOT NULL,
    "returnTo" TEXT NOT NULL,

    CONSTRAINT "chatgpt_sign_in_attempt_pkey" PRIMARY KEY ("stateHash")
);

-- CreateTable
CREATE TABLE "speech_key" (
    "organizationId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "provider" TEXT NOT NULL,
    "ciphertext" TEXT NOT NULL,
    "lastFour" TEXT NOT NULL,
    "region" TEXT,

    CONSTRAINT "speech_key_pkey" PRIMARY KEY ("organizationId")
);

-- CreateIndex
CREATE INDEX "chatgpt_sign_in_attempt_expiresAt_idx" ON "chatgpt_sign_in_attempt"("expiresAt");

-- AddForeignKey
ALTER TABLE "chatgpt_sign_in" ADD CONSTRAINT "chatgpt_sign_in_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chatgpt_sign_in_attempt" ADD CONSTRAINT "chatgpt_sign_in_attempt_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "speech_key" ADD CONSTRAINT "speech_key_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
