import { protectedProcedure, router } from "@/server/trpc/trpc";
import { listProjectSummaries } from "./_services/list-project-summaries";
import { ListProjectSummariesSchema } from "./_services/list-project-summaries.schema";

export const consoleRouter = router({
  listProjects: protectedProcedure
    .input(ListProjectSummariesSchema)
    .query(({ input, ctx }) =>
      listProjectSummaries({ ...input, userId: ctx.session.user.id }),
    ),
});
