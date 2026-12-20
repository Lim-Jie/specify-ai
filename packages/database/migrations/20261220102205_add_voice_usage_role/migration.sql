-- AlterTable
ALTER TABLE "voice_usage" ADD COLUMN     "role" TEXT NOT NULL DEFAULT 'consultant';

-- A Consultant waits while the Developer works for it, so of the turns already
-- counted, one that ran within another of its conversation was the Developer's.
UPDATE "voice_usage" AS inner_turn
SET "role" = 'developer'
FROM "voice_usage" AS outer_turn
WHERE outer_turn."conversationId" = inner_turn."conversationId"
  AND outer_turn."id" <> inner_turn."id"
  AND outer_turn."createdAt" > inner_turn."createdAt"
  AND outer_turn."createdAt" - outer_turn."durationMs" * INTERVAL '1 millisecond'
    < inner_turn."createdAt" - inner_turn."durationMs" * INTERVAL '1 millisecond';
