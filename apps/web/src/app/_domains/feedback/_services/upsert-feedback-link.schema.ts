import { GitHubItemUrlSchema } from "@/app/_domains/feedback";
import z from "zod";

export const UpsertFeedbackLinkSchema = z.object({ url: GitHubItemUrlSchema });

export type UpsertFeedbackLinkInput = z.infer<typeof UpsertFeedbackLinkSchema>;
