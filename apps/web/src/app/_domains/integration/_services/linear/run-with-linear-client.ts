import type { LinearClient } from "@linear/sdk";
import { prisma } from "@workspace/db";
import { getLinearClient } from "./linear-client";
import {
  isLinearRefusal,
  LinearKeyRefusedError,
  LinearNotConnectedError,
  LinearPermissionError,
} from "./linear-errors";
import { getValidLinearAccessToken } from "./token-access";
import { decryptToken } from "./token-crypto";

/**
 * Runs requests to Linear for the Organization. The two ways to connect part
 * here: the app's token is renewed when it has expired, while an API key never
 * expires and only a refused request tells that it is gone.
 */
export async function runWithLinearClient<T>(
  organizationId: string,
  run: (client: LinearClient) => Promise<T>,
  db: typeof prisma = prisma,
): Promise<T> {
  const installation = await db.linearInstallation.findUnique({
    where: { organizationId },
    select: {
      id: true,
      connectedWith: true,
      healthState: true,
      accessToken: true,
    },
  });
  if (!installation) throw new LinearNotConnectedError();

  if (installation.connectedWith !== "api_key") {
    const accessToken = await getValidLinearAccessToken(organizationId);
    return run(getLinearClient({ accessToken }));
  }

  if (installation.healthState === "reconnect_required") {
    throw new LinearKeyRefusedError();
  }

  // Read outside the try: a problem with our own encryption key is no refusal.
  const client = getLinearClient({
    apiKey: decryptToken(installation.accessToken),
  });

  try {
    return await run(client);
  } catch (error) {
    if (!isLinearRefusal(error)) throw error;
    // Linear does not document what it answers to a key without a permission,
    // so the key is asked for the one thing every key may read.
    if (await isKeyAccepted(client)) throw new LinearPermissionError();

    await db.linearInstallation.updateMany({
      // A key pasted since this request started is another one, and stays.
      where: { id: installation.id, accessToken: installation.accessToken },
      data: { healthState: "reconnect_required" },
    });
    throw new LinearKeyRefusedError();
  }
}

// An outage is thrown on: it says nothing about the key.
async function isKeyAccepted(client: LinearClient): Promise<boolean> {
  try {
    await client.viewer;
    return true;
  } catch (error) {
    if (isLinearRefusal(error)) return false;
    throw error;
  }
}
