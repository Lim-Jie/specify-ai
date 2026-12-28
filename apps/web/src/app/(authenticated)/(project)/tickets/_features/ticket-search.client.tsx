"use client";

import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@workspace/ui/components/input-group";
import { Search } from "lucide-react";
import { useEffect, useEffectEvent, useState } from "react";
import { TICKET_SEARCH_MAX_LENGTH } from "../_services/list-tickets.schema";

type TicketSearchProps = {
  value: string;
  onChange: (value: string) => void;
};

// Long enough to type the next letter: each search asks the server.
const PAUSE_MS = 300;

export function TicketSearch({ value, onChange }: TicketSearchProps) {
  const [draft, setDraft] = useState(value);
  // The last value both sides agreed on. When the address moves away from it,
  // by the back button or by Clear filters, the field follows.
  const [settled, setSettled] = useState(value);
  if (value !== settled) {
    setSettled(value);
    setDraft(value);
  }

  const search = useEffectEvent(() => {
    setSettled(draft);
    onChange(draft);
  });
  useEffect(() => {
    if (draft === settled) return;
    const timer = setTimeout(search, PAUSE_MS);
    return () => clearTimeout(timer);
  }, [draft, settled]);

  return (
    <InputGroup className="h-8 w-full sm:w-64">
      <InputGroupAddon>
        <Search />
      </InputGroupAddon>
      <InputGroupInput
        type="search"
        value={draft}
        maxLength={TICKET_SEARCH_MAX_LENGTH}
        onChange={(event) => setDraft(event.target.value)}
        placeholder="Search by ID or text"
        aria-label="Search by ID or text"
      />
    </InputGroup>
  );
}
