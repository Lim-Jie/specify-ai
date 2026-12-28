import { GitHubItemUrlSchema } from "@/app/_domains/feedback";
import z from "zod";

// What a Member attaches by hand. An agent can attach a Jira issue as well, see
// `FeedbackLinkUrlSchema`.
export const UpsertFeedbackLinkSchema = z.object({ url: GitHubItemUrlSchema });

export type UpsertFeedbackLinkInput = z.infer<typeof UpsertFeedbackLinkSchema>;
