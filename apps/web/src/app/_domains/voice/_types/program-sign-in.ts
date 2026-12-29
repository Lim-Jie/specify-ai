/**
 * How a program of this computer is signed in to the plan of its owner, as the
 * program itself says. The sign-in stays with the program.
 */
export type ProgramSignIn = {
  isSignedIn: boolean;
  /** Such as `Max`, or null when the program does not say. */
  plan: string | null;
};
