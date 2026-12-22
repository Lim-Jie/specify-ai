"use client";

import { usePlanGate } from "@/app/_domains/subscription";
import { isCloud } from "@/utils/environment/env";
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@workspace/ui/components/sidebar";
import { Blocks, CreditCard, Sparkles } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** What belongs to the Organization as a whole. */
export function AppNavigation() {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();
  const { isFreePlan } = usePlanGate();

  return (
    <SidebarGroup>
      <SidebarGroupLabel>Organization</SidebarGroupLabel>
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton
            asChild
            isActive={pathname.startsWith("/integrations")}
            tooltip="Integrations"
            className="data-[active=true]:[&>svg]:text-primary"
          >
            <Link href="/integrations" onClick={() => setOpenMobile(false)}>
              <Blocks />
              <span>Integrations</span>
            </Link>
          </SidebarMenuButton>
        </SidebarMenuItem>

        {isCloud() && (
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              isActive={pathname.startsWith("/account/billing")}
              tooltip={isFreePlan ? "Upgrade" : "Billing"}
              className="data-[active=true]:[&>svg]:text-primary"
            >
              <Link
                href="/account/billing"
                onClick={() => setOpenMobile(false)}
              >
                {isFreePlan ? (
                  <Sparkles className="text-amber-500" />
                ) : (
                  <CreditCard />
                )}
                <span>{isFreePlan ? "Upgrade" : "Billing"}</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        )}
      </SidebarMenu>
    </SidebarGroup>
  );
}
