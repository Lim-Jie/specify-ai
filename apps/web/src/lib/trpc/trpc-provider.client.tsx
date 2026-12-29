"use client";

import { getQueryClient, getUrl, TRPCProvider } from "@/lib/trpc/trpc-client";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  createTRPCClient,
  httpBatchLink,
  httpLink,
  splitLink,
} from "@trpc/client";
import type { AppRouter } from "@/server/trpc/routers/_app";
import superjson from "superjson";

const linkOptions = { transformer: superjson, url: getUrl() };
const trpcClient = createTRPCClient<AppRouter>({
  links: [
    splitLink({
      // A batch is answered once its slowest request is, so a slow one asks to
      // go alone.
      condition: ({ context }) => context.skipBatch === true,
      true: httpLink(linkOptions),
      false: httpBatchLink(linkOptions),
    }),
  ],
});

type TRPCProviderWrapperProps = {
  children: React.ReactNode;
};

export function TRPCProviderWrapper({ children }: TRPCProviderWrapperProps) {
  // NOTE: Avoid useState when initializing the query client if you don't
  //       have a suspense boundary between this and the code that may
  //       suspend because React will throw away the client on the initial
  //       render if it suspends and there is no boundary
  const queryClient = getQueryClient();

  return (
    <QueryClientProvider client={queryClient}>
      <TRPCProvider trpcClient={trpcClient} queryClient={queryClient}>
        {children}
      </TRPCProvider>
    </QueryClientProvider>
  );
}
