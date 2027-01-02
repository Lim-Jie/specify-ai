"use client";

import { Button } from "@workspace/ui/components/button";
import { useState } from "react";
import { DeleteWebhookEndpointDialog } from "./delete-webhook-endpoint-dialog.client";

type DeleteWebhookEndpointButtonProps = {
  endpointId: string;
  url: string;
};

export function DeleteWebhookEndpointButton({
  endpointId,
  url,
}: DeleteWebhookEndpointButtonProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <Button
        variant="outline"
        className="text-destructive hover:text-destructive"
        onClick={() => setIsOpen(true)}
      >
        Delete endpoint
      </Button>
      <DeleteWebhookEndpointDialog
        endpointId={endpointId}
        url={url}
        open={isOpen}
        onOpenChange={setIsOpen}
      />
    </>
  );
}
