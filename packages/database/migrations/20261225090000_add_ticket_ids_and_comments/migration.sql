-- Ticket IDs: a prefix per Project, fixed at creation, and a counter that
-- only goes up, so a number is never handed out twice.
ALTER TABLE "project" ADD COLUMN "lastTicketNumber" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "ticketPrefix" TEXT;

-- The rule of `deriveTicketPrefix`: the first three ASCII letters of the name,
-- upper case, or `SPC` when the name has fewer than three. Every prefix has
-- three letters, so one with letters added below never equals a derived one.
UPDATE "project"
SET "ticketPrefix" = CASE
    WHEN length(regexp_replace("name", '[^A-Za-z]', '', 'g')) >= 3
        THEN upper(left(regexp_replace("name", '[^A-Za-z]', '', 'g'), 3))
    ELSE 'SPC'
END;

-- A ticket ID must name one Feedback across the Organization, so Projects that
-- derive the same prefix keep it in creation order: the first keeps it, the
-- next ones add the letters of `listTicketPrefixCandidates`: A to Z, then AA.
UPDATE "project" AS p
SET "ticketPrefix" = p."ticketPrefix" || CASE
    WHEN ranked."k" < 26 THEN chr(65 + ranked."k")
    ELSE chr(64 + ranked."k" / 26) || chr(65 + ranked."k" % 26)
END
FROM (
    SELECT "id", row_number() OVER (
        PARTITION BY "organizationId", "ticketPrefix" ORDER BY "createdAt", "id"
    )::integer - 2 AS "k"
    FROM "project"
) AS ranked
WHERE p."id" = ranked."id" AND ranked."k" >= 0;

ALTER TABLE "project" ALTER COLUMN "ticketPrefix" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "project_organizationId_ticketPrefix_key" ON "project"("organizationId", "ticketPrefix");

ALTER TABLE "feedback" ADD COLUMN "ticketNumber" INTEGER NOT NULL DEFAULT 0;

-- Existing Feedback is numbered per Project, oldest first.
UPDATE "feedback" AS f
SET "ticketNumber" = numbered."ticketNumber"
FROM (
    SELECT "id", row_number() OVER (
        PARTITION BY "projectId" ORDER BY "createdAt", "id"
    ) AS "ticketNumber"
    FROM "feedback"
) AS numbered
WHERE f."id" = numbered."id";

UPDATE "project" AS p
SET "lastTicketNumber" = counted."lastTicketNumber"
FROM (
    SELECT "projectId", max("ticketNumber") AS "lastTicketNumber"
    FROM "feedback"
    GROUP BY "projectId"
) AS counted
WHERE p."id" = counted."projectId";

-- CreateIndex
CREATE UNIQUE INDEX "feedback_projectId_ticketNumber_key" ON "feedback"("projectId", "ticketNumber");

-- Every insert takes the next number of its Project, whatever the writer. The
-- UPDATE locks the Project row, so two Feedback created at the same moment
-- wait for each other and never share a number.
CREATE FUNCTION "feedback_assign_ticket_number"() RETURNS TRIGGER AS $$
BEGIN
    UPDATE "project"
    SET "lastTicketNumber" = "lastTicketNumber" + 1
    WHERE "id" = NEW."projectId"
    RETURNING "lastTicketNumber" INTO NEW."ticketNumber";
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "feedback_assign_ticket_number"
BEFORE INSERT ON "feedback"
FOR EACH ROW
EXECUTE FUNCTION "feedback_assign_ticket_number"();

-- A ticket ID never changes once given.
CREATE FUNCTION "feedback_keep_ticket_number"() RETURNS TRIGGER AS $$
BEGIN
    NEW."ticketNumber" := OLD."ticketNumber";
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "feedback_keep_ticket_number"
BEFORE UPDATE OF "ticketNumber" ON "feedback"
FOR EACH ROW
WHEN (OLD."ticketNumber" IS DISTINCT FROM NEW."ticketNumber")
EXECUTE FUNCTION "feedback_keep_ticket_number"();

-- CreateTable
CREATE TABLE "feedback_comment" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "feedbackId" TEXT NOT NULL,
    "authorKind" TEXT NOT NULL,
    "authorUserId" TEXT,
    "authorReviewerId" TEXT,
    "body" TEXT NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "feedback_comment_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "feedback_comment_authorKind_check" CHECK ("authorKind" IN ('member', 'reviewer'))
);

-- CreateIndex
CREATE INDEX "feedback_comment_feedbackId_createdAt_idx" ON "feedback_comment"("feedbackId", "createdAt");

-- CreateIndex
CREATE INDEX "feedback_comment_authorUserId_idx" ON "feedback_comment"("authorUserId");

-- CreateIndex
CREATE INDEX "feedback_comment_authorReviewerId_idx" ON "feedback_comment"("authorReviewerId");

-- AddForeignKey
ALTER TABLE "feedback_comment" ADD CONSTRAINT "feedback_comment_feedbackId_fkey" FOREIGN KEY ("feedbackId") REFERENCES "feedback"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feedback_comment" ADD CONSTRAINT "feedback_comment_authorUserId_fkey" FOREIGN KEY ("authorUserId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feedback_comment" ADD CONSTRAINT "feedback_comment_authorReviewerId_fkey" FOREIGN KEY ("authorReviewerId") REFERENCES "reviewer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
