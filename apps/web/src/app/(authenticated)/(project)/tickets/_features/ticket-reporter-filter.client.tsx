"use client";

import { ReviewerAvatar } from "@/app/_domains/project/_components/reviewer-avatar.client";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxTrigger,
} from "@workspace/ui/components/combobox";
import { InputGroupAddon } from "@workspace/ui/components/input-group";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { Search } from "lucide-react";
import type { ListTicketReportersOutput } from "../_services/list-ticket-reporters";
import { TicketFilterButton } from "./ticket-filter-button.client";
import { TicketFilterMenu } from "./ticket-filter-menu.client";

type Reporter = ListTicketReportersOutput[number];

const LABEL = "Reporter";

// More than this many are quicker to search than to read through.
const MAX_WITHOUT_SEARCH = 10;

type TicketReporterFilterProps = {
  projectId: string;
  /** Ids of Reviewers, empty for all of them. */
  values: string[];
  onChange: (values: string[]) => void;
};

export function TicketReporterFilter({
  projectId,
  values,
  onChange,
}: TicketReporterFilterProps) {
  const trpc = useTRPC();
  const reportersQuery = useQuery(
    trpc.authenticated.projects.feedback.listTicketReporters.queryOptions({
      projectId,
    }),
  );

  return matchQueryStatus(reportersQuery, {
    // As wide as the button, so the filters after it stay where they are.
    Loading: <Skeleton className="h-10 w-28" />,
    Errored: (
      <p className="text-sm text-destructive">
        Failed to load the reporter filter.
      </p>
    ),
    Empty: (
      <TicketFilterMenu
        label={LABEL}
        options={[]}
        values={values}
        onChange={onChange}
        emptyMessage="No reporters yet."
      />
    ),
    Success: ({ data: reporters }) =>
      reporters.length > MAX_WITHOUT_SEARCH ? (
        <ReporterSearch
          reporters={reporters}
          values={values}
          onChange={onChange}
        />
      ) : (
        <TicketFilterMenu
          label={LABEL}
          options={reporters.map((reporter) => ({
            ...toFilterOption(reporter),
            content: <ReporterName reporter={reporter} />,
          }))}
          values={values}
          onChange={onChange}
        />
      ),
  });
}

function toFilterOption({ id, name }: Reporter) {
  return { values: [id], label: name };
}

type ReporterSearchProps = Omit<TicketReporterFilterProps, "projectId"> & {
  reporters: Reporter[];
};

/** The same menu with a search field, for a long list. */
function ReporterSearch({ reporters, values, onChange }: ReporterSearchProps) {
  return (
    <Combobox
      multiple
      autoHighlight
      items={reporters}
      value={reporters.filter(({ id }) => values.includes(id))}
      isItemEqualToValue={(a, b) => a.id === b.id}
      // An id of nobody here drops out with the next choice: it matches nothing.
      onValueChange={(chosen) => onChange(chosen.map(({ id }) => id))}
      itemToStringLabel={(reporter) =>
        [reporter.name, describeNamesake(reporter)].join(" ")
      }
    >
      <ComboboxTrigger
        // A screen reader names a button by its text, a combobox it does not.
        role="button"
        render={
          <TicketFilterButton
            label={LABEL}
            options={reporters.map(toFilterOption)}
            values={values}
          />
        }
      />
      <ComboboxContent aria-label={LABEL} className="w-72">
        <ComboboxInput
          showTrigger={false}
          placeholder="Search reporters"
          aria-label="Search reporters"
        >
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
        </ComboboxInput>
        <ComboboxEmpty>No reporter found.</ComboboxEmpty>
        <ComboboxList>
          {(reporter: Reporter) => (
            <ComboboxItem
              key={reporter.id}
              value={reporter}
              // The check stands on the left, as in the other filters.
              className="pr-2 pl-8 *:data-[slot=combobox-item-indicator]:right-auto *:data-[slot=combobox-item-indicator]:left-2"
            >
              <ReporterName reporter={reporter} />
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}

type ReporterNameProps = {
  reporter: Reporter;
};

function ReporterName({ reporter }: ReporterNameProps) {
  const details = describeNamesake(reporter);

  return (
    <>
      <ReviewerAvatar reviewer={reporter} size={20} />
      <span className="min-w-0">
        <span className="block truncate" title={reporter.name}>
          {reporter.name}
        </span>
        {details && (
          <span className="block text-sm wrap-anywhere text-muted-foreground">
            {details}
          </span>
        )}
      </span>
    </>
  );
}

function describeNamesake({ namesake }: Reporter) {
  if (!namesake) return "";
  const { firstTicketId, email } = namesake;
  return `First ticket ${firstTicketId}${email ? `, ${email}` : ""}`;
}
