import { loginUrl } from "@/app/_constants/routes";
import { auth } from "@/server/auth";
import type { LayoutParams } from "@/types/next";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@workspace/ui/components/sidebar";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { BreadcrumbProvider } from "../_components/dashboard/breadcrumb-provider.client";
import { Breadcrumbs } from "../_components/dashboard/breadcrumbs.client";
import { ThemeToggle } from "../_components/theme-toggle.client";
import { AdminSidebar } from "./_features/sidebar/admin-sidebar.server";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminLayout({ children }: LayoutParams) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session || session.user.role !== "admin") {
    redirect(loginUrl);
  }

  return (
    <SidebarProvider>
      <BreadcrumbProvider>
        <AdminSidebar />

        <SidebarInset className="min-w-0">
          <header className="flex h-14 shrink-0 items-center justify-between gap-2">
            <div className="flex w-full min-w-0 items-center justify-between gap-3 px-5 md:px-8">
              <div className="flex min-w-0 items-center gap-2">
                <SidebarTrigger className="-ml-2 shrink-0" />
                <Breadcrumbs />
              </div>

              <ThemeToggle variant="ghost" size="icon-sm" />
            </div>
          </header>

          <main className="px-5 pt-5 pb-16 md:px-8 md:pt-6">{children}</main>
        </SidebarInset>
      </BreadcrumbProvider>
    </SidebarProvider>
  );
}
