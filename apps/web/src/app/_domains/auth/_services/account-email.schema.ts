import { z } from "zod";

/** What every account form that sends an email has in common. */
export const AccountEmailSchema = z.object({
  email: z.email("Invalid email address."),
});
