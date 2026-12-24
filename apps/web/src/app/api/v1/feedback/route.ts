import { isAllowedOrigin } from "@/app/_domains/project/_helpers/is-allowed-origin";
import { findProjectByPublicId } from "@/app/_domains/project/_services/find-project-by-public-id";
import { findReviewerByToken } from "@/app/_domains/project/_services/find-reviewer-by-token";
import { checkRateLimit } from "@/server/rate-limit/check-rate-limit";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import { readScreenshotField } from "./_helpers/read-screenshot-field";
import { createFeedback } from "./_services/create-feedback";
import { CreateFeedbackSchema } from "./_services/create-feedback.schema";
import { createFeedbackScreenshot } from "@/app/_domains/feedback/_services/create-feedback-screenshot";
import { getFeedbackCapacity } from "@/app/_domains/feedback/_services/get-feedback-capacity";
import { listFeedbacks } from "./_services/list-feedbacks";

// POST /api/v1/feedback — submit new feedback (multipart)
export async function POST(req: NextRequest) {
  const project = await findProjectByPublicId(req.headers.get("x-api-key"));
  if (!project) {
    console.warn("[feedback] unauthorized: invalid API key");
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isAllowedOrigin(req.headers, project.siteUrl)) {
    return NextResponse.json({ error: "Origin not allowed" }, { status: 403 });
  }

  const reviewerToken = req.headers.get("x-reviewer-token");
  const reviewer = await findReviewerByToken(reviewerToken, project.id);
  if (!reviewer) {
    return NextResponse.json(
      { error: "Invalid reviewer token" },
      { status: 403 },
    );
  }

  const { allowed } = await checkRateLimit(project.id, "submit");
  if (!allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Try again later." },
      { status: 429 },
    );
  }

  // Checked before the body is read, as it always has been: an Organization at
  // its ceiling is refused without uploading anything.
  const capacity = await getFeedbackCapacity(project.organizationId);
  if (!capacity.allowed) {
    return NextResponse.json(
      {
        error: "Feedback limit reached for this organization's plan.",
        code: "RESOURCE_LIMIT_EXCEEDED",
        current: capacity.current,
        limit: capacity.limit,
      },
      { status: 403 },
    );
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: "Invalid form data" }, { status: 400 });
  }

  const rawData = formData.get("data");
  if (typeof rawData !== "string") {
    return NextResponse.json({ error: "Missing data field" }, { status: 400 });
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawData);
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON in data field" },
      { status: 400 },
    );
  }

  const parsed = CreateFeedbackSchema.safeParse(parsedJson);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: z.flattenError(parsed.error) },
      { status: 422 },
    );
  }

  const data = parsed.data;

  // Both pictures are checked before either is stored, so a refused submit
  // leaves no file behind.
  const screenshot = await readScreenshotField(formData, "screenshot");
  // The second one only means something beside the changes it shows.
  const screenshotAfter = data.suggestedChanges?.length
    ? await readScreenshotField(formData, "screenshotAfter")
    : ({ kind: "none" } as const);
  for (const field of [screenshot, screenshotAfter]) {
    if (field.kind === "refused") {
      return NextResponse.json(
        { error: field.error },
        { status: field.status },
      );
    }
  }

  const [screenshotId, screenshotAfterId] = await Promise.all([
    storeScreenshot(project.id, "screenshot", screenshot),
    storeScreenshot(project.id, "screenshot-after", screenshotAfter),
  ]);

  const feedback = await createFeedback({
    projectId: project.id,
    reviewerId: reviewer.id,
    screenshotId,
    screenshotAfterId,
    data,
  });

  return NextResponse.json(feedback, { status: 201 });
}

// A storage failure is not a reason to lose the Feedback: the submit goes on
// without the picture, as it always has.
async function storeScreenshot(
  projectId: string,
  name: "screenshot" | "screenshot-after",
  field: Awaited<ReturnType<typeof readScreenshotField>>,
) {
  if (field.kind !== "file") return undefined;
  try {
    return await createFeedbackScreenshot({
      projectId,
      name,
      contentType: field.contentType,
      body: field.body,
    });
  } catch (err) {
    console.error(`[feedback] ${name} upload failed:`, err);
    return undefined;
  }
}

// GET /api/v1/feedback — fetch feedback for a page
export async function GET(req: NextRequest) {
  const project = await findProjectByPublicId(req.headers.get("x-api-key"));
  if (!project) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isAllowedOrigin(req.headers, project.siteUrl)) {
    return NextResponse.json({ error: "Origin not allowed" }, { status: 403 });
  }

  const reviewerToken = req.headers.get("x-reviewer-token");
  const reviewer = await findReviewerByToken(reviewerToken, project.id);
  if (!reviewer) {
    return NextResponse.json(
      { error: "Invalid reviewer token" },
      { status: 403 },
    );
  }

  const { allowed } = await checkRateLimit(reviewer.id, "read");
  if (!allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Try again later." },
      { status: 429 },
    );
  }

  const { searchParams } = req.nextUrl;
  const url = searchParams.get("url");

  const feedback = await listFeedbacks({
    projectId: project.id,
    pageUrl: url ?? undefined,
  });

  return NextResponse.json({ feedback });
}
