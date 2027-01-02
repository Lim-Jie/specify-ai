"use client";

import type { GetLinearConnectOptionsOutput } from "../../_services/get-linear-connect-options";
import { LinearConnectMethods } from "./linear-connect-methods.client";

type LinearNotConnectedProps = {
  options: GetLinearConnectOptionsOutput;
};

export function LinearNotConnected({ options }: LinearNotConnectedProps) {
  return (
    <div className="flex flex-col gap-4">
      <p className="max-w-2xl text-sm text-muted-foreground">
        No Linear workspace connected. Once connected, new comments become
        Linear issues, and a status changed on one side changes on the other.
      </p>
      <LinearConnectMethods options={options} submitLabel="Connect Linear" />
    </div>
  );
}
