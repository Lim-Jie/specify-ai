import { domainErrorResponse } from "@/server/errors/http-response";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { agentError } from "../_helpers/agent-error";
import { isAuthFailure } from "../_helpers/is-auth-failure";
import { GetProjectQuerySchema } from "../_services/agent.schema";
import { requireAgentAuth } from "../_services/require-agent-auth";
import { getProject } from "./_services/get-project";

export async function GET(req: NextRequest) {
  const auth = await requireAgentAuth(
    req.headers.get("authorization"),
    "feedbacks:read",
    "agent:read",
  );
  if (isAuthFailure(auth)) return auth;
  const agentToken = auth;

  const parsed = GetProjectQuerySchema.safeParse({
    project: req.nextUrl.searchParams.get("project") ?? undefined,
  });

  if (!parsed.success) {
    return agentError("Validation failed", "VALIDATION_ERROR", 422);
  }

  try {
    const project = await getProject({
      project: parsed.data.project,
      organizationProjects: agentToken.organization.projects,
    });

    console.info(
      `[agent-api] project:get tokenId=${agentToken.id} project=${project.id}`,
    );

    return NextResponse.json(project);
  } catch (error) {
    const response = domainErrorResponse(error);
    if (!response) throw error;
    return response;
  }
}
