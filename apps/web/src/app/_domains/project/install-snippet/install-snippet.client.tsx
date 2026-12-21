"use client";

import { CodeSnippet } from "@/app/_components/code-snippet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select";
import { useState } from "react";
import {
  buildSpecifyJavaScriptSnippet,
  buildSpecifyReactSnippet,
  buildSpecifyScriptSnippet,
} from "../_helpers/specify-snippets";

type InstallSnippetProps = {
  /** The Project public ID, `proj_...`. */
  publicId: string;
  /** Where the dashboard runs. */
  origin: string;
};

const VERSIONS = [
  { name: "React", language: "TSX", build: buildSpecifyReactSnippet },
  {
    name: "JavaScript",
    language: "JavaScript",
    build: buildSpecifyJavaScriptSnippet,
  },
  { name: "HTML", language: "HTML", build: buildSpecifyScriptSnippet },
] as const;

/** What a developer adds to a site, for the way that site is built. */
export function InstallSnippet({ publicId, origin }: InstallSnippetProps) {
  const [name, setName] = useState<string>(VERSIONS[0].name);
  const { language, build } =
    VERSIONS.find((version) => version.name === name) ?? VERSIONS[0];

  return (
    <CodeSnippet
      language={language}
      code={build(publicId, origin)}
      picker={<VersionPicker name={name} onChange={setName} />}
    />
  );
}

type VersionPickerProps = {
  name: string;
  onChange: (name: string) => void;
};

function VersionPicker({ name, onChange }: VersionPickerProps) {
  return (
    <Select value={name} onValueChange={onChange}>
      <SelectTrigger
        size="sm"
        aria-label="Version of the example"
        className="gap-1 border-0 bg-transparent px-2 text-xs shadow-none hover:bg-code data-[size=sm]:h-6 dark:bg-transparent dark:hover:bg-code [&_svg]:!text-code-muted [&_svg]:!opacity-100"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper" align="end">
        {VERSIONS.map((version) => (
          <SelectItem key={version.name} value={version.name}>
            {version.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
