"use client";

import { getFeedbackStatusAppearance } from "@/app/_domains/feedback/_components/feedback-status-appearance";
import { useIsLargeScreen } from "@/app/_hooks/use-is-large-screen";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@workspace/ui/components/sheet";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@workspace/ui/components/tabs";
import { cn } from "@workspace/ui/lib/utils";
import { parseAsBoolean, useQueryState } from "nuqs";
import { useRef, useState } from "react";
import { getFeedbackDetailSections } from "../../_helpers/feedback-detail";
import type { ListFeedbackOutput } from "../../_services/list-feedback";
import { AddFeedbackComment } from "./add-feedback-comment.client";
import { FeedbackActionsMenu } from "./feedback-actions-menu.client";
import { FeedbackConversation } from "./feedback-conversation.client";
import { FeedbackDetailsTab } from "./feedback-details-tab.client";
import { FeedbackMoreInfo } from "./feedback-more-info.client";
import { FeedbackOverview } from "./feedback-overview.client";
import { FeedbackPropertiesRail } from "./feedback-properties-rail.client";
import { useFeedbackTextForm } from "./use-feedback-text-form";

type FeedbackItem = ListFeedbackOutput[number];

type PanelProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
};

type FeedbackDetailPanelProps = PanelProps & {
  feedback: FeedbackItem | null;
};

export function FeedbackDetailPanel({
  feedback,
  ...panelProps
}: FeedbackDetailPanelProps) {
  if (!feedback) return null;

  // By its id, so the next Feedback opens on its Overview, with no edit begun.
  return (
    <FeedbackSheet key={feedback.id} feedback={feedback} {...panelProps} />
  );
}

const TAB_CLASS_NAME =
  "flex min-w-0 flex-col gap-5 p-5 lg:col-start-1 lg:row-start-1 lg:pt-16";

// The Overview is all a narrow screen has, so it is no tab there.
const NOT_A_TAB = {
  role: undefined,
  tabIndex: undefined,
  "aria-labelledby": undefined,
};

type FeedbackSheetProps = PanelProps & {
  feedback: FeedbackItem;
};

function FeedbackSheet({
  feedback,
  open,
  onOpenChange,
  projectId,
}: FeedbackSheetProps) {
  // Beside `feedbackId` in the address, so a link can land on the player.
  const [isPlayerOpen, setIsPlayerOpen] = useQueryState(
    "player",
    parseAsBoolean.withDefault(false),
  );
  const sheetRef = useRef<HTMLDivElement>(null);
  const isLargeScreen = useIsLargeScreen();
  const [chosenTab, setChosenTab] = useState("overview");
  const tab = isLargeScreen ? chosenTab : "overview";
  const textForm = useFeedbackTextForm(feedback);
  const sections = getFeedbackDetailSections(feedback);
  const { voiceConversationId } = feedback;

  function showTab(next: string) {
    setChosenTab(next);
    sheetRef.current?.scrollTo({ top: 0 });
  }

  function close() {
    void setIsPlayerOpen(null);
    onOpenChange(false);
  }

  return (
    <Sheet
      open={open}
      onOpenChange={() => {
        if (!textForm.hasUnsavedText) return close();
        showTab("overview");
        textForm.askToSave();
      }}
    >
      <SheetContent
        ref={sheetRef}
        // The share keeps a strip of the page in view on a small laptop.
        className="w-full gap-0 overflow-y-auto outline-none sm:w-3/4 sm:max-w-3xl lg:w-7/8 lg:max-w-280"
        // Focus on the panel itself: its first control can sit below a long
        // text, which the focus would scroll past.
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          (event.currentTarget as HTMLElement).focus();
        }}
        onEscapeKeyDown={(event) => {
          if (!textForm.isEditing) return;
          event.preventDefault();
          textForm.cancel();
        }}
      >
        <SheetTitle className="sr-only">
          Feedback {feedback.ticketId}
        </SheetTitle>
        <SheetDescription className="sr-only">
          View and manage feedback details
        </SheetDescription>

        <FeedbackActionsMenu
          feedback={feedback}
          textForm={textForm}
          onEdit={() => {
            showTab("overview");
            textForm.start();
          }}
          onDeleted={close}
          className="absolute top-2 right-9 text-muted-foreground"
        />

        <div
          className={cn(
            "h-1 w-full shrink-0",
            getFeedbackStatusAppearance(feedback.status).swatchClassName,
          )}
        />

        {/* On a wide screen the comment box sits under the Feedback, and the
            properties, Timeline and Activity fill the column beside them. */}
        <Tabs
          value={tab}
          onValueChange={showTab}
          className="grid grow content-start gap-0 lg:grid-cols-[minmax(0,1fr)_21rem] lg:grid-rows-[auto_1fr]"
        >
          {isLargeScreen && (
            // Over the whole column, so it stays in view as the tab scrolls.
            <div className="sticky top-0 z-10 col-start-1 row-span-full row-start-1 self-start bg-background px-5 py-3">
              <TabsList>
                <TabsTrigger value="overview">Overview</TabsTrigger>
                {voiceConversationId && (
                  <TabsTrigger value="conversation">Conversation</TabsTrigger>
                )}
                <TabsTrigger value="details">Details</TabsTrigger>
              </TabsList>
            </div>
          )}

          <TabsContent
            value="overview"
            className={TAB_CLASS_NAME}
            {...(isLargeScreen ? {} : NOT_A_TAB)}
          >
            <FeedbackOverview
              feedback={feedback}
              projectId={projectId}
              textForm={textForm}
              isLargeScreen={isLargeScreen}
              onViewConversation={() => showTab("conversation")}
              isPlayerOpen={isPlayerOpen}
              onPlayerOpenChange={(next) => void setIsPlayerOpen(next || null)}
            />
          </TabsContent>
          {voiceConversationId && (
            <TabsContent value="conversation" className={TAB_CLASS_NAME}>
              <FeedbackConversation conversationId={voiceConversationId} />
            </TabsContent>
          )}
          <TabsContent value="details" className={TAB_CLASS_NAME}>
            <FeedbackDetailsTab
              feedback={feedback}
              sections={sections}
              projectId={projectId}
            />
          </TabsContent>

          <FeedbackPropertiesRail
            feedback={feedback}
            projectId={projectId}
            isLargeScreen={isLargeScreen}
          />

          <div
            className={cn(
              "min-w-0 border-t p-5 lg:col-start-1 lg:row-start-2 lg:border-t-0 lg:pt-0",
              // Out of sight, not gone: it keeps a comment half written.
              tab !== "overview" && "hidden",
            )}
          >
            <AddFeedbackComment feedbackId={feedback.id} />
          </div>

          {!isLargeScreen && (
            <FeedbackMoreInfo
              feedback={feedback}
              sections={sections}
              projectId={projectId}
            />
          )}
        </Tabs>
      </SheetContent>
    </Sheet>
  );
}
