/**
 * The agent API's HTTP boundary (ADR 0012): agent auth, parsing, transport
 * codes and the `DomainError` mapping live here, so the `_services/` function
 * below stays transport-agnostic.
 */

import { BadRequestError } from "@/server/errors/domain-errors";
import { domainErrorResponse } from "@/server/errors/http-response";
import { readJsonWithin } from "@/server/http/read-body-within";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  agentError,
  agentRequestTooLarge,
} from "../../../_helpers/agent-error";
import { isAuthFailure } from "../../../_helpers/is-auth-failure";
import {
  FeedbackIdSchema,
  LinkFeedbackSchema,
} from "../../../_services/agent.schema";
import { requireAgentAuth } from "../../../_services/require-agent-auth";
import { addFeedbackLink } from "./_services/add-feedback-link";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, context: RouteContext) {
  const auth = await requireAgentAuth(
    req.headers.get("authorization"),
    "feedbacks:link",
    "agent:write",
  );
  if (isAuthFailure(auth)) return auth;
  const agentToken = auth;

  const { id } = await context.params;
  const idParsed = FeedbackIdSchema.safeParse(id);
  if (!idParsed.success) {
    return agentError("Invalid feedback ID", "VALIDATION_ERROR", 422);
  }

  const body = await readJsonWithin(req);
  if (body.failure === "too-large") return agentRequestTooLarge();
  if (body.failure) {
    return agentError("Invalid JSON body", "VALIDATION_ERROR", 422);
  }

  const parsed = LinkFeedbackSchema.safeParse(body.value);
  if (!parsed.success) {
    // The schema's own words: they tell the agent which addresses are links.
    const message = parsed.error.issues[0]?.message ?? "Validation failed";
    return agentError(message, "VALIDATION_ERROR", 422);
  }

  try {
    const link = await addFeedbackLink({
      feedbackId: idParsed.data,
      url: parsed.data.url,
      organizationProjects: agentToken.organization.projects,
    });

    console.info(
      `[agent-api] feedbacks:link tokenId=${agentToken.id} feedbackId=${link.feedbackId} url=${link.url}`,
    );

    return NextResponse.json(link);
  } catch (error) {
    // A host that is no Jira site is known only once the Feedback is found, and
    // is refused like any other wrong address.
    if (error instanceof BadRequestError) {
      return agentError(error.message, "VALIDATION_ERROR", 422);
    }
    const response = domainErrorResponse(error);
    if (!response) throw error;
    return response;
  }
}
