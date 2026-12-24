"use client";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@workspace/ui/components/breadcrumb";
import Link from "next/link";
import * as React from "react";
import {
  type BreadcrumbItem as BreadcrumbEntry,
  useBreadcrumbs,
} from "./breadcrumb-provider.client";

type BreadcrumbLabelProps = {
  breadcrumb: BreadcrumbEntry;
  isLast: boolean;
};

function BreadcrumbLabel({ breadcrumb, isLast }: BreadcrumbLabelProps) {
  if (isLast) {
    return (
      <BreadcrumbPage className="truncate">{breadcrumb.label}</BreadcrumbPage>
    );
  }

  if (breadcrumb.link) {
    return (
      <BreadcrumbLink asChild className="truncate">
        <Link href={breadcrumb.link}>{breadcrumb.label}</Link>
      </BreadcrumbLink>
    );
  }

  return <span className="truncate">{breadcrumb.label}</span>;
}

type BreadcrumbsProps = {
  /** What the page belongs to, shown as text ahead of its path. */
  root?: React.ReactNode;
};

export function Breadcrumbs({ root }: BreadcrumbsProps) {
  const { breadcrumbs } = useBreadcrumbs();

  const hasRoot = root !== undefined;

  if (!hasRoot && breadcrumbs.length === 0) {
    return null;
  }

  return (
    <Breadcrumb className="min-w-0">
      {/* Short of room, short names keep their width and long ones share the rest. */}
      <BreadcrumbList className="grid auto-cols-[minmax(0,auto)] grid-flow-col justify-start">
        {hasRoot && (
          <BreadcrumbItem className="min-w-0">
            <span className="truncate">{root}</span>
          </BreadcrumbItem>
        )}
        {breadcrumbs.map((breadcrumb, index) => {
          const isLast = index === breadcrumbs.length - 1;

          return (
            <React.Fragment key={index}>
              {(hasRoot || index > 0) && <BreadcrumbSeparator />}
              <BreadcrumbItem className="min-w-0">
                <BreadcrumbLabel breadcrumb={breadcrumb} isLast={isLast} />
              </BreadcrumbItem>
            </React.Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
