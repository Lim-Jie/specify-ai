export type ServiceConnection = {
  isConnected: boolean;
  /** Nothing goes through until somebody does something about it here. */
  needsAttention: boolean;
  label: string;
};

/** What the services say of a connection, though not each says all of it. */
type Installation = {
  createdAt: Date;
  healthState?: string;
  needsReconnect?: boolean;
  isTokenReadable?: boolean;
};

/** How a service is connected, told without opening its settings. */
export function describeServiceConnection(
  installation: Installation | null,
): ServiceConnection {
  if (!installation) {
    return {
      isConnected: false,
      needsAttention: false,
      label: "Not connected",
    };
  }
  const { healthState, needsReconnect, isTokenReadable } = installation;
  if (healthState === "pending_site_selection") {
    return { isConnected: false, needsAttention: true, label: "Choose a site" };
  }
  if (
    healthState === "reconnect_required" ||
    needsReconnect === true ||
    isTokenReadable === false
  ) {
    return {
      isConnected: false,
      needsAttention: true,
      label: "Reconnection required",
    };
  }
  return { isConnected: true, needsAttention: false, label: "Connected" };
}
