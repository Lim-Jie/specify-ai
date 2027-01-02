import { deleteAssets } from "@/server/storage/delete-assets";

/**
 * Removes the pictures stored for a Feedback that could not be saved. Nothing
 * points at them, so nobody would find them later. A failure is only logged:
 * the caller has the reason the Feedback was not saved to report.
 */
export async function deleteUnusedScreenshots(
  screenshotIds: (string | undefined)[],
) {
  const stored = screenshotIds.filter((id) => id !== undefined);
  if (stored.length === 0) return;
  try {
    await deleteAssets(stored);
  } catch (error) {
    console.error(
      "Failed to remove the pictures of an unsaved Feedback:",
      error,
    );
  }
}
