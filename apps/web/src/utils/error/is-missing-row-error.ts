/** Whether Prisma refused an `update` or a `delete` because no row matched its `where`. */
export function isMissingRowError(error: unknown) {
  return error instanceof Error && "code" in error && error.code === "P2025";
}
