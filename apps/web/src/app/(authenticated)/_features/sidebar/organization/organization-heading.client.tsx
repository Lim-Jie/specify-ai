"use client";

import { useActiveOrganization } from "@/lib/auth";
import { getInitials } from "@/utils/text/get-initials";
import { resolveS3Url } from "@/utils/url/resolve-s3-url";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@workspace/ui/components/avatar";
import { ActiveOrganizationName } from "./active-organization-name.client";

/** Says what the name is: an Organization can be called like the product. */
export function OrganizationHeading() {
  const { data: activeOrg } = useActiveOrganization();

  return (
    <div className="flex min-w-0 flex-col px-2.5 py-1.5">
      <span className="text-xs text-muted-foreground">Organization</span>
      <span className="flex min-w-0 items-center gap-2 text-base font-semibold">
        {activeOrg?.logo && (
          <Avatar className="size-5 rounded-sm">
            <AvatarImage
              src={resolveS3Url(activeOrg.logo)}
              alt=""
              className="object-cover"
            />
            <AvatarFallback className="rounded-sm text-[10px]">
              {getInitials(activeOrg.name)}
            </AvatarFallback>
          </Avatar>
        )}
        <span className="truncate">
          <ActiveOrganizationName />
        </span>
      </span>
    </div>
  );
}
