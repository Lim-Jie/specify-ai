"use client";

import { useActiveOrganization, useListOrganizations } from "@/lib/auth";
import {
  DropdownMenuItem,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from "@workspace/ui/components/dropdown-menu";
import { useSidebar } from "@workspace/ui/components/sidebar";
import { ArrowLeftRight, Plus } from "lucide-react";
import { useSwitchOrganization } from "./use-switch-organization";

type SwitchOrganizationMenuProps = {
  onCreate: () => void;
};

export function SwitchOrganizationMenu({
  onCreate,
}: SwitchOrganizationMenuProps) {
  const { data: activeOrg } = useActiveOrganization();
  const { data: organizations, error } = useListOrganizations();
  const switchOrganization = useSwitchOrganization();
  const { isMobile } = useSidebar();

  // With one Organization there is nothing to switch to.
  if (!error && (organizations?.length ?? 0) < 2) {
    return (
      <DropdownMenuItem onSelect={onCreate}>
        <Plus className="mr-2 size-4" />
        Create organization
      </DropdownMenuItem>
    );
  }

  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger className="cursor-pointer">
        <ArrowLeftRight className="mr-2 size-4" />
        Switch organization
      </DropdownMenuSubTrigger>
      <DropdownMenuPortal>
        <DropdownMenuSubContent
          // A phone has no room beside the menu, so it opens under its own row.
          sideOffset={isMobile ? -220 : undefined}
          alignOffset={isMobile ? 36 : undefined}
          className="max-h-(--radix-dropdown-menu-content-available-height) w-56 overflow-y-auto"
        >
          {error ? (
            <p className="px-2 py-1.5 text-sm text-destructive">
              Failed to load your organizations
            </p>
          ) : (
            <DropdownMenuRadioGroup
              value={activeOrg?.id}
              onValueChange={(organizationId) => {
                if (organizationId !== activeOrg?.id) {
                  switchOrganization.mutate(organizationId);
                }
              }}
            >
              {organizations?.map((org) => (
                <DropdownMenuRadioItem
                  key={org.id}
                  value={org.id}
                  className="cursor-pointer"
                >
                  <span className="truncate">{org.name}</span>
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={onCreate}>
            <Plus />
            Create organization
          </DropdownMenuItem>
        </DropdownMenuSubContent>
      </DropdownMenuPortal>
    </DropdownMenuSub>
  );
}
