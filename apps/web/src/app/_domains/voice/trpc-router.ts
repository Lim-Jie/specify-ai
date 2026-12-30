import { protectedProcedure, router } from "@/server/trpc/trpc";
import {
  AiConnectionRefSchema,
  UpdateAiModelSchema,
} from "./_services/ai-connection-ref.schema";
import { createChatGptSignIn } from "./_services/chatgpt/create-chatgpt-sign-in";
import { CreateChatGptSignInSchema } from "./_services/chatgpt/create-chatgpt-sign-in.schema";
import { completeAssistantSetup } from "./_services/complete-assistant-setup";
import { deleteSpeechKey } from "./_services/delete-speech-key";
import { DeleteSpeechKeySchema } from "./_services/delete-speech-key.schema";
import { disconnectAiConnection } from "./_services/disconnect-ai-connection";
import { getAssistantSetup } from "./_services/get-assistant-setup";
import { GetAssistantSetupSchema } from "./_services/get-assistant-setup.schema";
import { getConnectionModels } from "./_services/get-connection-models";
import { getGrokStatus } from "./_services/get-grok-status";
import { selectAiConnection } from "./_services/select-ai-connection";
import { updateAiKey } from "./_services/update-ai-key";
import { UpdateAiKeySchema } from "./_services/update-ai-key.schema";
import { updateAiModel } from "./_services/update-ai-model";
import { updateSpeechKey } from "./_services/update-speech-key";
import { UpdateSpeechKeySchema } from "./_services/update-speech-key.schema";

/**
 * What the voice assistant of an Organization runs on and listens with. Who may
 * see and change it is a fact of the membership, so each service checks it.
 */
export const assistantRouter = router({
  getSetup: protectedProcedure
    .input(GetAssistantSetupSchema)
    .query(({ input, ctx }) =>
      getAssistantSetup({ ...input, userId: ctx.session.user.id }),
    ),
  getGrokStatus: protectedProcedure
    .input(GetAssistantSetupSchema)
    .query(({ input, ctx }) =>
      getGrokStatus({ ...input, userId: ctx.session.user.id }),
    ),
  completeSetup: protectedProcedure.mutation(({ ctx }) =>
    completeAssistantSetup({ userId: ctx.session.user.id }),
  ),
  updateKey: protectedProcedure
    .input(UpdateAiKeySchema)
    .mutation(({ input, ctx }) =>
      updateAiKey({ ...input, userId: ctx.session.user.id }),
    ),
  createChatGptSignIn: protectedProcedure
    .input(CreateChatGptSignInSchema)
    .mutation(({ input, ctx }) =>
      createChatGptSignIn({ ...input, userId: ctx.session.user.id }),
    ),
  selectConnection: protectedProcedure
    .input(AiConnectionRefSchema)
    .mutation(({ input, ctx }) =>
      selectAiConnection({ ...input, userId: ctx.session.user.id }),
    ),
  disconnect: protectedProcedure
    .input(AiConnectionRefSchema)
    .mutation(({ input, ctx }) =>
      disconnectAiConnection({ ...input, userId: ctx.session.user.id }),
    ),
  getModels: protectedProcedure
    .input(AiConnectionRefSchema)
    .query(({ input, ctx }) =>
      getConnectionModels({ ...input, userId: ctx.session.user.id }),
    ),
  updateModel: protectedProcedure
    .input(UpdateAiModelSchema)
    .mutation(({ input, ctx }) =>
      updateAiModel({ ...input, userId: ctx.session.user.id }),
    ),
  updateSpeechKey: protectedProcedure
    .input(UpdateSpeechKeySchema)
    .mutation(({ input, ctx }) =>
      updateSpeechKey({ ...input, userId: ctx.session.user.id }),
    ),
  deleteSpeechKey: protectedProcedure
    .input(DeleteSpeechKeySchema)
    .mutation(({ input, ctx }) =>
      deleteSpeechKey({ ...input, userId: ctx.session.user.id }),
    ),
});
