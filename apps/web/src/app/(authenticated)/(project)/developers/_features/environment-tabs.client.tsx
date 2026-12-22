"use client";

import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@workspace/ui/components/tabs";

type EnvironmentTabsProps = {
  /** The steps for a site on localhost. */
  development: React.ReactNode;
  /** The steps for a site that is deployed. */
  production: React.ReactNode;
};

export function EnvironmentTabs({
  development,
  production,
}: EnvironmentTabsProps) {
  return (
    <Tabs defaultValue="development" className="gap-8">
      <TabsList>
        <TabsTrigger value="development">Development</TabsTrigger>
        <TabsTrigger value="production">Production</TabsTrigger>
      </TabsList>
      <TabsContent value="development">{development}</TabsContent>
      <TabsContent value="production">{production}</TabsContent>
    </Tabs>
  );
}
