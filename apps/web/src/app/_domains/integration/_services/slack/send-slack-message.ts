import { isSlackRefusal } from "../../_helpers/slack/is-slack-refusal";
import type { SlackBlock } from "./slack-client";

type SlackMessage = {
  blocks: SlackBlock[];
  /** What a notification shows of the message. */
  text: string;
  /** The whole message without blocks. */
  plainText: string;
};

type SlackMessageForm = { blocks?: SlackBlock[]; text: string };

const BLOCK_ERRORS = ["invalid_blocks", "invalid_blocks_format"];
// Slack downloads the picture before it posts, and refuses the whole message
// when it cannot, or when the channel takes no pictures.
const PICTURE_ERRORS = [...BLOCK_ERRORS, "posting_to_channel_denied"];

/**
 * Sends a message in the fullest form that Slack takes: as it was built, then
 * without its picture, then as text alone, which has no block to refuse. `send`
 * posts a form or puts it in the place of an earlier message.
 */
export async function sendSlackMessage<Sent>(
  { blocks, text, plainText }: SlackMessage,
  send: (form: SlackMessageForm) => Promise<Sent>,
): Promise<Sent> {
  try {
    return await send({ blocks, text });
  } catch (error) {
    const withoutPicture = blocks.filter(({ type }) => type !== "image");
    if (
      withoutPicture.length < blocks.length &&
      isSlackRefusal(error, PICTURE_ERRORS)
    ) {
      return sendSlackMessage(
        { blocks: withoutPicture, text, plainText },
        send,
      );
    }
    if (!isSlackRefusal(error, BLOCK_ERRORS)) throw error;
    return send({ text: plainText });
  }
}
