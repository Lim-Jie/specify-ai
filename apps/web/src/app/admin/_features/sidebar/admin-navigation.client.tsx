"use client";

import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@workspace/ui/components/sidebar";
import { AudioLines, LayoutDashboard, Quote, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const HOME = "/admin" as const;

const ITEMS = [
  { label: "Dashboard", href: HOME, icon: LayoutDashboard },
  { label: "Users", href: "/admin/users" as const, icon: Users },
  { label: "Testimonials", href: "/admin/testimonials" as const, icon: Quote },
  { label: "Voice assistant", href: "/admin/voice" as const, icon: AudioLines },
];

export function AdminNavigation() {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();

  return (
    <SidebarGroup>
      <SidebarGroupLabel>Site admin</SidebarGroupLabel>
      <SidebarMenu>
        {ITEMS.map(({ label, href, icon: Icon }) => (
          <SidebarMenuItem key={href}>
            <SidebarMenuButton
              asChild
              isActive={
                pathname === href ||
                // Every admin page starts with the address of the first one.
                (href !== HOME && pathname.startsWith(`${href}/`))
              }
              tooltip={label}
            >
              <Link href={href} onClick={() => setOpenMobile(false)}>
                <Icon />
                <span>{label}</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
    </SidebarGroup>
  );
}
