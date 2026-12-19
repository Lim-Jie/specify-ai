-- AlterTable
ALTER TABLE "feedback" ADD COLUMN     "originalRequest" TEXT,
ADD COLUMN     "requestType" TEXT,
ADD COLUMN     "voiceConversationId" TEXT;

-- AlterTable
ALTER TABLE "widget_config" ADD COLUMN     "voiceEnabled" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "voice_settings" (
    "id" TEXT NOT NULL DEFAULT 'instance',
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "claudeTokenCiphertext" TEXT,
    "claudeTokenLastFour" TEXT,
    "claudeTokenSetAt" TIMESTAMP(3),
    "model" TEXT NOT NULL DEFAULT 'claude-opus-5-5',
    "effort" TEXT NOT NULL DEFAULT 'low',
    "dailyTurnLimit" INTEGER DEFAULT 300,
    "planUsage" JSONB,
    "planUsageAt" TIMESTAMP(3),

    CONSTRAINT "voice_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "voice_conversation" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "projectId" TEXT NOT NULL,
    "reviewerId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "claudeSessionId" TEXT,
    "startPageUrl" TEXT NOT NULL,
    "lastActivityAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),
    "endedReason" TEXT,

    CONSTRAINT "voice_conversation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "voice_message" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "toolName" TEXT,
    "pageUrl" TEXT,
    "interrupted" BOOLEAN NOT NULL DEFAULT false,
    "at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "voice_message_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "voice_usage" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "conversationId" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "effort" TEXT NOT NULL,
    "inputTokens" INTEGER NOT NULL,
    "outputTokens" INTEGER NOT NULL,
    "cacheReadTokens" INTEGER NOT NULL,
    "cacheCreationTokens" INTEGER NOT NULL,
    "apiEquivalentUsd" DOUBLE PRECISION NOT NULL,
    "firstTextMs" INTEGER,
    "durationMs" INTEGER NOT NULL,

    CONSTRAINT "voice_usage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "voice_conversation_projectId_lastActivityAt_idx" ON "voice_conversation"("projectId", "lastActivityAt");

-- CreateIndex
CREATE INDEX "voice_conversation_reviewerId_lastActivityAt_idx" ON "voice_conversation"("reviewerId", "lastActivityAt");

-- CreateIndex
CREATE INDEX "voice_message_conversationId_at_idx" ON "voice_message"("conversationId", "at");

-- CreateIndex
CREATE INDEX "voice_usage_createdAt_idx" ON "voice_usage"("createdAt");

-- CreateIndex
CREATE INDEX "voice_usage_projectId_createdAt_idx" ON "voice_usage"("projectId", "createdAt");

-- CreateIndex
CREATE INDEX "voice_usage_conversationId_idx" ON "voice_usage"("conversationId");

-- CreateIndex
CREATE INDEX "feedback_voiceConversationId_idx" ON "feedback"("voiceConversationId");

-- AddForeignKey
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_voiceConversationId_fkey" FOREIGN KEY ("voiceConversationId") REFERENCES "voice_conversation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voice_conversation" ADD CONSTRAINT "voice_conversation_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voice_conversation" ADD CONSTRAINT "voice_conversation_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "reviewer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voice_message" ADD CONSTRAINT "voice_message_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "voice_conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voice_usage" ADD CONSTRAINT "voice_usage_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "voice_conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voice_usage" ADD CONSTRAINT "voice_usage_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
