"use client";

import { organization } from "@/lib/auth";
import { useMutation } from "@tanstack/react-query";
import { useSidebar } from "@workspace/ui/components/sidebar";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

export function useSwitchOrganization() {
  const router = useRouter();
  const { setOpenMobile } = useSidebar();

  return useMutation({
    mutationFn: async (organizationId: string) => {
      // setActive reports a refusal in its result instead of rejecting.
      const { error } = await organization.setActive({ organizationId });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      setOpenMobile(false);
      // The open page may show something of the previous Organization.
      router.push("/console");
    },
    onError: () => {
      toast.error("Could not switch organization. Please try again.");
    },
  });
}
