import "server-only";

import { createMailer } from "./mailer-factory";
import type { Mailer } from "./types";

let instance: Mailer | undefined;
const getMailer = () => (instance ??= createMailer());

/** Whether the email settings of this server are enough to build a mailer. */
export function canSendEmail() {
  try {
    getMailer();
    return true;
  } catch (error) {
    console.error("Email is not set up:", error);
    return false;
  }
}

export const mailer: Mailer = {
  get emails() {
    return getMailer().emails;
  },
  get contacts() {
    return getMailer().contacts;
  },
};

export type { Mailer } from "./types";
