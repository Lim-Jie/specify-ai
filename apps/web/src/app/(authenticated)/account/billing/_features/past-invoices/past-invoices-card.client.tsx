"use client";

import {
  SettingsCard,
  SettingsSection,
} from "@/app/(authenticated)/_components/settings-section";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { useQuery } from "@tanstack/react-query";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { Alert, AlertDescription } from "@workspace/ui/components/alert";
import { Button } from "@workspace/ui/components/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@workspace/ui/components/empty";
import { Skeleton } from "@workspace/ui/components/skeleton";
import type { ReactNode } from "react";

function formatDate(date: Date): string {
  return date.toLocaleDateString("en-US", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function PastInvoicesCard() {
  const trpc = useTRPC();

  const getPastInvoicesQuery = useQuery(
    trpc.authenticated.account.billing.invoices.list.queryOptions(),
  );

  return matchQueryStatus(getPastInvoicesQuery, {
    Loading: (
      <SettingsSection title="Invoices">
        <SettingsCard>
          {[1, 2, 3].map((i) => (
            <InvoiceRow
              key={i}
              date={<Skeleton className="h-5 w-36" />}
              total={<Skeleton className="h-5 w-16" />}
            >
              <Skeleton className="h-8.5 w-24" />
            </InvoiceRow>
          ))}
        </SettingsCard>
      </SettingsSection>
    ),
    Errored: (
      <SettingsSection title="Invoices">
        <Alert variant="destructive">
          <AlertDescription>
            An error occurred while loading your invoices.
          </AlertDescription>
        </Alert>
      </SettingsSection>
    ),
    Empty: (
      <SettingsSection title="Invoices">
        <SettingsCard>
          <Empty>
            <EmptyHeader>
              <EmptyTitle>No invoices</EmptyTitle>
              <EmptyDescription>
                You don&apos;t have any invoices yet.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        </SettingsCard>
      </SettingsSection>
    ),
    dataKey: "invoices",
    Success: ({ data }) => (
      <SettingsSection title="Invoices">
        <SettingsCard className="max-h-120 overflow-y-auto">
          {data.invoices.map((invoice) => (
            <InvoiceRow
              key={invoice.id}
              date={formatDate(new Date(invoice.created * 1000))}
              total={`${((invoice.total || 0) / 100).toFixed(2)} €`}
            >
              {invoice.invoice_pdf && (
                <Button variant="outline" size="sm" asChild>
                  <a
                    href={invoice.invoice_pdf}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Download
                  </a>
                </Button>
              )}
            </InvoiceRow>
          ))}
        </SettingsCard>
      </SettingsSection>
    ),
  });
}

type InvoiceRowProps = {
  date: ReactNode;
  total: ReactNode;
  /** The link to the PDF, when Stripe has one. */
  children: ReactNode;
};

function InvoiceRow({ date, total, children }: InvoiceRowProps) {
  return (
    <div className="flex items-center gap-4 px-5 py-4 md:px-6">
      <div className="min-w-0 flex-1 text-base">{date}</div>
      <div className="text-base tabular-nums">{total}</div>
      <div className="flex w-26 justify-end">{children}</div>
    </div>
  );
}
