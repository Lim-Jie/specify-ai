import {
  createDiagnosticsRecorder,
  FEEDBACK_ADDED_EVENT,
  isSamePage,
  readPageRedactor,
  watchPageAddress,
} from "@workspace/widget-core";
import type {
  DiagnosticsRecorder,
  FeedbackClient,
  FeedbackItem,
  SelectionGeometry,
  WidgetPosition,
} from "@workspace/widget-core";

import { createAnnotationMode } from "./annotation.js";
import { resolveAreaContainer } from "./area-container.js";
import { createAreaFrame } from "./area-frame.js";
import type { AreaRect } from "./area-gesture.js";
import { createCommentPopover } from "./comment-popover.js";
import { createCorners } from "./corners.js";
import { createFeedbackList } from "./feedback-list.js";
import { createFocusShade } from "./focus-shade.js";
import type { NarratedRecordingOffer } from "./narrated-eligibility.js";
import { createNarratedFlow } from "./narrated-flow.js";
import { buildFeedbackPayload } from "./feedback-payload.js";
import { WIDGET_ATTRIBUTE } from "./capture-attributes.js";
import { guardHost } from "./host-guard.js";
import type { HostedWidget } from "./instance.js";
import {
  isNavigableUrl,
  storePendingFeedback,
  takePendingFeedback,
  watchLocation,
} from "./navigation.js";
import type { ResolvedDisplayOptions } from "./options.js";
import { createPictureViewer } from "./picture-viewer.js";
import type { PinPoint } from "./pin-placement.js";
import { createCommentThread } from "./comment-thread.js";
import { createPinPopover } from "./pin-popover.js";
import { anchorBeside, anchorBelow } from "./popover-shell.js";
import { createPinLayer, hasOpenPin, resolveTarget } from "./pins.js";
import type {
  LoadRecorder,
  PageRecording,
  RecordingFile,
} from "./recorder/contract.js";
import { uploadRecording } from "./recording-upload.js";
import { getPositionStyle } from "./position.js";
import { captureViewportScreenshot } from "./screenshot.js";
import type { CaptureViewportScreenshotOptions } from "./screenshot.js";
import { settleScreenshot } from "./screenshot-fallback.js";
import {
  measureAreaGeometry,
  measureSelectionGeometry,
} from "./selection-geometry.js";
import { createWidgetState } from "./state.js";
import { accentRule, WIDGET_CSS } from "./styles.js";
import type { CreateToolbar } from "./toolbar.js";

type MountInput = {
  options: ResolvedDisplayOptions;
  client: FeedbackClient;
  reviewerToken: string;
  /** Whether the Project's config asks for the product link in the list. */
  branding: boolean;
  /**
   * Fetches the recorder file: at mount for the automatic Recording, else on
   * "Start recording". Without it there is no Recording.
   */
  loadRecorder: LoadRecorder | undefined;
  /** Where a narrated Recording can be made; `null` leaves the control out. */
  narratedRecording: NarratedRecordingOffer | null;
  /** Whether a narrated Recording already made is resumed or offered here. */
  narratedTakesPart: boolean;
  createToolbar: CreateToolbar;
  /** Whether the page goes dark and blurred around a Selection. */
  isSelectionFocused: () => boolean;
  /** Answers whether somebody else shows the Feedback pressed on the list. */
  showElsewhere: (item: FeedbackItem) => boolean;
};

// `selected` covers the comment popover in every state: typing, submitting, error.
// `narrated` hands the Widget to the narrated flow, which keeps its own steps.
type WidgetMode = "idle" | "annotating" | "selected" | "narrated";

const sessionStore = () => window.sessionStorage;

// Lets the host page lay out before the pending item is activated, then scrolled to.
const PENDING_ACTIVATE_DELAY_MS = 100;
const PENDING_SCROLL_DELAY_MS = 200;

function stackAlignment(position: WidgetPosition) {
  if (position.includes("bottom")) return "flex-end";
  if (position.includes("top")) return "flex-start";
  return "center";
}

// The stack hugs the screen edge it is anchored to, and grows away from it.
function applyStackLayout(stack: HTMLElement, position: WidgetPosition) {
  Object.assign(stack.style, getPositionStyle(position));
  stack.style.flexDirection = position.includes("right")
    ? "row-reverse"
    : "row";
  stack.style.alignItems = stackAlignment(position);
}

/**
 * Renders the Widget into an open shadow root on a light-DOM host appended to
 * `document.body`. The caller has already decided the Widget should mount.
 */
export function mountWidget({
  options,
  client,
  reviewerToken,
  branding,
  loadRecorder,
  narratedRecording,
  narratedTakesPart,
  createToolbar,
  isSelectionFocused,
  showElsewhere,
}: MountInput): HostedWidget {
  const host = document.createElement("div");
  host.setAttribute(WIDGET_ATTRIBUTE, "");

  const shadow = host.attachShadow({ mode: "open" });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(WIDGET_CSS);
  const accent = new CSSStyleSheet();
  accent.replaceSync(accentRule(options.color));
  shadow.adoptedStyleSheets = [sheet, accent];
  const unguardHost = guardHost(host, shadow);

  const stopWatching = watchPageAddress();
  // Starts at mount, stops on destroy. A site that opted out keeps its own
  // `console` and requests.
  let recorder: DiagnosticsRecorder | null = null;
  if (options.captureDiagnostics) {
    recorder = createDiagnosticsRecorder({ apiOrigin: options.apiOrigin });
    recorder.start();
  }
  // A return through the back/forward cache starts a new page session, as the
  // Recording's buffer does on its own.
  const onPageShow = (event: PageTransitionEvent) => {
    if (event.persisted) recorder?.reset();
  };
  window.addEventListener("pageshow", onPageShow);

  // The recorder file may still be on its way; it starts when it arrives.
  let recording: PageRecording | null = null;
  if (options.captureRecording) {
    void loadRecorder?.().then((module) => {
      if (module && !destroyed) {
        recording = module.startRecording(readPageRedactor);
      }
    });
  }

  let mode: WidgetMode = "idle";
  let selection: {
    /** The clicked element, or the container of an area. */
    element: Element;
    pinPoint: PinPoint;
    geometry: SelectionGeometry;
    /** Null when the site turned Screenshots off. */
    screenshot: Promise<Blob | null> | null;
    /** Where it is now, for a picture taken later. */
    readFocus?: () => AreaRect | null;
    recording: Promise<RecordingFile | null> | null;
  } | null = null;

  function setMode(next: WidgetMode) {
    // Read before the card or pill hides, which drops the focus to the page.
    const returnFocus = next !== "narrated" && narrated.hasFocus();
    mode = next;
    if (next !== "narrated") narrated.leave();
    // Annotating and commenting take over the page; a pin popover would sit in the way.
    if (next !== "idle") closePinPopover();
    // The card stands beside the collapsed button, in the list's place.
    toolbar.setActive(next === "annotating" || next === "selected");
    if (next === "idle" || next === "narrated") setListOpen(false);
    if (next === "annotating") annotation.start();
    else annotation.stop();
    if (next !== "selected") {
      selection = null;
      popover.close();
      areaFrame.hide();
      shade.hide();
      recording?.resume();
    }
    // Keyboard users land back on the toolbar, never on the page's top.
    if (returnFocus) toolbar.focus();
  }

  const overlay = document.createElement("div");
  overlay.className = "overlay";
  overlay.setAttribute("part", "overlay");
  overlay.append(...createCorners(document));
  overlay.hidden = true;

  const shade = createFocusShade(document, { isBlurred: true });
  const pinShade = createFocusShade(document, { isBlurred: false });
  const areaFrame = createAreaFrame(document, shadow);
  const viewer = createPictureViewer(document, options.labels);

  const hint = document.createElement("div");
  hint.className = "hint";
  hint.setAttribute("part", "hint");
  hint.setAttribute("aria-hidden", "true");
  hint.textContent = options.labels.annotationHint;
  hint.hidden = true;

  // Before the pins, which stay bright on the dark page.
  shadow.append(...pinShade.elements);
  const pinLayer = createPinLayer(
    document,
    shadow,
    options.labels,
    {
      ...pinShade,
      // The page is dark already around what the Reviewer writes about.
      follow: (readBox) =>
        pinShade.follow(() => (mode === "selected" ? null : readBox())),
    },
    createAreaFrame(document, shadow, "area pin-area"),
    (item, pin) => {
      if (pinPopover.itemId === item.id) {
        pinPopover.dismiss();
        return;
      }
      // Leaves the comment popover but stays in feedback mode, like the React Embed.
      if (mode === "selected") setMode("annotating");
      openPinPopover(item, pin);
    },
  );
  // After the pins, which go dark with the page.
  shadow.append(...shade.elements);
  const state = createWidgetState({
    isVisible: true,
    feedbackItems: [],
    showPins: true,
  });

  function setFeedbackItems(next: readonly FeedbackItem[]) {
    const open = next.filter(hasOpenPin);
    const pinned = open.filter(({ pageUrl }) =>
      isSamePage(pageUrl, window.location.href),
    );
    pinLayer.render(pinned);
    // A narrated Recording's Feedback has no pin: its popover opens from the
    // list. A pin drawn by somebody else may be of any page.
    pinPopover.sync([
      ...(onCloseElsewhere ? open : pinned),
      ...next.filter((item) => item.narratedRecording),
    ]);
    list.render(next);
    state.set({ feedbackItems: next });
  }

  // A refusal can mean that the team has decided since the list was read, so the
  // popover, which shows the reason, gets the decision too.
  async function change(request: Promise<unknown>) {
    try {
      await request;
    } catch (error) {
      if (!destroyed) void loadFeedback();
      throw error;
    }
  }

  const pinPopover = createPinPopover(document, shadow, options.labels, {
    thread: createCommentThread(
      document,
      options.labels,
      client,
      reviewerToken,
    ),
    async onSave(item, comment) {
      await change(client.updateFeedback(item.id, { comment }, reviewerToken));
      if (destroyed) return;
      setFeedbackItems(
        state.current.feedbackItems.map((current) =>
          current.id === item.id ? { ...current, comment } : current,
        ),
      );
      void loadFeedback();
    },
    async onDelete(item) {
      await change(client.deleteFeedback(item.id, reviewerToken));
      if (destroyed) return;
      setFeedbackItems(
        state.current.feedbackItems.filter(({ id }) => id !== item.id),
      );
      void loadFeedback();
    },
    onClose: leavePinPopover,
  });
  let popoverOnList = false;
  /** Set while the popover is open at a pin that is not ours. */
  let onCloseElsewhere: (() => void) | null = null;

  function leavePinPopover() {
    popoverOnList = false;
    pinLayer.setActive(null);
    const tell = onCloseElsewhere;
    onCloseElsewhere = null;
    tell?.();
  }

  function openPinPopover(item: FeedbackItem, pin: HTMLElement) {
    leavePinPopover();
    pinPopover.open(item, {
      follow: (floating) => anchorBelow(pin, floating),
      returnFocus: () => pin.focus(),
    });
    pinLayer.setActive(item);
  }

  // Beside the list, on the side away from the screen edge the list slides from.
  function openListPopover(item: FeedbackItem) {
    const side = options.position.includes("right") ? "left" : "right";
    leavePinPopover();
    pinPopover.open(item, {
      follow: (floating) => anchorBeside(list.element, floating, side),
      returnFocus: () => {
        if (list.isOpen) list.focusRow(item.id);
      },
    });
    popoverOnList = true;
  }

  function closePinPopover() {
    pinPopover.close();
    leavePinPopover();
  }

  let pendingChecked = false;
  const pendingTimers: ReturnType<typeof setTimeout>[] = [];

  async function loadFeedback() {
    try {
      const { feedback } = await client.getFeedback(reviewerToken);
      if (destroyed) return;
      setFeedbackItems(feedback);
      if (!pendingChecked) {
        pendingChecked = true;
        restorePendingFeedback();
      }
    } catch {
      // The Widget works without pins when the list cannot be loaded
    }
  }

  // Set by a list row for another page, just before navigating there.
  function restorePendingFeedback() {
    const pendingId = takePendingFeedback(sessionStore);
    const pending = state.current.feedbackItems.find(
      ({ id }) => id === pendingId,
    );
    if (!pending) return;
    pendingTimers.push(
      setTimeout(() => {
        activate(pending);
        pendingTimers.push(
          setTimeout(() => scrollToTarget(pending), PENDING_SCROLL_DELAY_MS),
        );
      }, PENDING_ACTIVATE_DELAY_MS),
    );
  }

  function scrollToTarget(item: FeedbackItem) {
    resolveTarget(item)?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }

  // Opens the item's pin popover, or only points at its element when it has no
  // pin, until the next press.
  function activate(item: FeedbackItem) {
    const pin = state.current.showPins ? pinLayer.pinOf(item.id) : null;
    if (pin) {
      openPinPopover(item, pin);
      return;
    }
    pinPopover.close();
    pinLayer.setActive(item);
    window.addEventListener(
      "pointerdown",
      () => {
        if (!pinPopover.itemId) pinLayer.setActive(null);
      },
      { capture: true, once: true },
    );
  }

  // Best-effort and never awaited by the submit: a missing screenshot is not an error.
  async function attachScreenshot(
    feedbackId: string,
    pending: Promise<Blob | null>,
    readFocus?: CaptureViewportScreenshotOptions["readFocus"],
  ) {
    const screenshot = await settleScreenshot(pending, (capture) =>
      captureViewportScreenshot({ ...capture, readFocus }),
    );
    if (!screenshot) return;
    try {
      await client.attachScreenshot(feedbackId, screenshot, reviewerToken);
      if (!destroyed) void loadFeedback();
    } catch (err) {
      console.warn("[specify] screenshot upload failed:", err);
    }
  }

  function attachRecording(feedbackId: string, file: RecordingFile) {
    const { attachRecording } = client;
    if (!attachRecording) return;
    void uploadRecording(() =>
      attachRecording.call(
        client,
        feedbackId,
        file.file,
        { durationMs: file.durationMs, formatVersion: file.formatVersion },
        reviewerToken,
      ),
    );
  }

  // Geometry, Recording and Screenshot are all read in the tick of the Selection.
  function select(
    element: Element,
    pinPoint: PinPoint,
    geometry: SelectionGeometry,
    reference: Element,
    readBox: () => AreaRect | null,
  ) {
    // Taken first, so it ends at the Selection, before the Widget reacts to it.
    // Recording stays suspended until the comment form closes.
    const pendingRecording = client.attachRecording
      ? (recording?.take() ?? null)
      : null;
    setMode("selected");
    const readFocus = isSelectionFocused() ? readBox : undefined;
    // Started before the popover opens; the host is excluded from the capture either way.
    selection = {
      element,
      pinPoint,
      geometry,
      screenshot: options.captureScreenshot
        ? captureViewportScreenshot({ readFocus })
        : null,
      readFocus,
      recording: pendingRecording,
    };
    if (readFocus) shade.follow(readFocus);
    popover.open(reference);
    // Compression settles while the Reviewer types; a later Selection owns the form.
    void pendingRecording?.then((file) => {
      if (file && selection?.recording === pendingRecording) {
        popover.showRecordingIncluded(file.durationMs);
      }
    });
  }

  const annotation = createAnnotationMode(
    document,
    { overlay, areaFrame, hint },
    {
      onSelect(element, click) {
        select(
          element,
          click,
          measureSelectionGeometry(element, click),
          element,
          () => (element.isConnected ? element.getBoundingClientRect() : null),
        );
      },
      onSelectArea(area) {
        const container = resolveAreaContainer(document, area);
        const geometry = measureAreaGeometry(area);
        const box = container.getBoundingClientRect();
        select(
          container,
          { x: area.left, y: area.top },
          geometry,
          areaFrame.element,
          () => {
            if (!container.isConnected) return null;
            const now = container.getBoundingClientRect();
            return {
              ...area,
              left: area.left + now.left - box.left,
              top: area.top + now.top - box.top,
            };
          },
        );
        areaFrame.follow(container, area);
      },
      onCancel() {
        // Escape from inside the Feedback popover closes the popover only.
        if (pinPopover.hasFocus) return;
        if (list.isOpen) closeList();
        else setMode("idle");
      },
    },
  );

  const popover = createCommentPopover(document, shadow, options.labels, {
    async onSubmit(comment) {
      if (!selection) return;
      const { screenshot, readFocus } = selection;
      const payload = buildFeedbackPayload({
        comment,
        element: selection.element,
        pinPoint: selection.pinPoint,
        selection: selection.geometry,
        diagnosticTrail: recorder?.snapshot(),
        customMetadata: options.customMetadata,
        isScreenshotFocused: Boolean(screenshot && readFocus),
      });
      // Compressed while the Reviewer typed, so this is settled in practice.
      const recordingFile = await selection.recording;
      const created = await client.createFeedback(
        {
          ...payload,
          ...(recordingFile && { recordingFollows: true }),
          ...(screenshot && { screenshotFollows: true }),
        },
        reviewerToken,
      );
      // Without a capture, the fallback must not run either: it would take one.
      if (screenshot) void attachScreenshot(created.id, screenshot, readFocus);
      if (recordingFile) attachRecording(created.id, recordingFile);
      if (destroyed) return;
      setFeedbackItems([...state.current.feedbackItems, created]);
      void loadFeedback();
    },
    onClose() {
      if (mode === "selected") setMode("idle");
    },
  });

  const list = createFeedbackList(
    document,
    {
      labels: options.labels,
      position: options.position,
      brandingUrl: branding ? options.apiOrigin : null,
    },
    {
      onSelect(item) {
        // No pin to reach on its page: the popover opens from the list, wherever it started.
        if (item.narratedRecording) {
          if (pinPopover.itemId === item.id) {
            pinPopover.dismiss();
            return;
          }
          if (mode === "selected") setMode("annotating");
          openListPopover(item);
          return;
        }
        if (showElsewhere(item)) {
          setListOpen(false);
          return;
        }
        if (!isSamePage(item.pageUrl, window.location.href)) {
          if (!isNavigableUrl(item.pageUrl)) return;
          storePendingFeedback(sessionStore, item.id);
          // A route in the fragment reloads nothing, so the list would stay.
          setListOpen(false);
          window.location.href = item.pageUrl;
          return;
        }
        if (mode === "selected") setMode("annotating");
        // It would cover the element the Reviewer asked to see.
        setListOpen(false);
        scrollToTarget(item);
        activate(item);
      },
      onEnlarge: viewer.open,
      onClose: closeList,
    },
  );

  function setListOpen(open: boolean) {
    if (open === list.isOpen) return;
    if (!open && popoverOnList) closePinPopover();
    list.setOpen(open);
    toolbar.setListShown(open);
    // The panel covers the toolbar and has a close button of its own.
    toolbar.element.hidden = open;
    if (!open) return;
    list.focusRow();
    void loadFeedback();
  }

  function closeList() {
    setListOpen(false);
    toolbar.focusList();
  }

  const narrated = createNarratedFlow({
    document,
    shadow,
    options,
    client,
    reviewerToken,
    loadRecorder,
    offer: narratedRecording,
    takesPart: narratedTakesPart,
    host: {
      enter: () => setMode("narrated"),
      exit: setMode,
      setToolbarHidden(hidden) {
        toolbar.element.hidden = hidden;
      },
      pageRecording: () => recording,
      diagnostics: () => recorder,
      onSent(sent, screenshot) {
        if (screenshot) void attachScreenshot(sent.id, screenshot);
        // A retry answered with the Feedback already created must not list it twice.
        setFeedbackItems([
          ...state.current.feedbackItems.filter(({ id }) => id !== sent.id),
          sent,
        ]);
        void loadFeedback();
      },
    },
  });

  const toolbar = createToolbar(document, options, {
    onStart: () => setMode("annotating"),
    onExit: () => setMode("idle"),
    onTogglePins: togglePins,
    onToggleList: () => setListOpen(!list.isOpen),
    onTheme(theme) {
      host.dataset.theme = theme;
    },
    ...(narrated.open && { onNarrate: narrated.open }),
  });
  toolbar.setListShown(false);
  if (toolbar.css) {
    const own = new CSSStyleSheet();
    own.replaceSync(toolbar.css);
    shadow.adoptedStyleSheets = [...shadow.adoptedStyleSheets, own];
  }

  const stack = document.createElement("div");
  stack.className = "stack";
  applyStackLayout(stack, options.position);
  // First, so it sits nearest the screen edge in the toolbar's place.
  stack.append(...narrated.pill, toolbar.element);
  if (narrated.card) stack.append(narrated.card);
  shadow.append(
    overlay,
    hint,
    stack,
    list.backdrop,
    list.element,
    viewer.element,
  );

  // A client-side route change shows the new page's pins and drops the active
  // item. An anchor leaves the Reviewer on the page, with what they are writing.
  let shownAt = window.location.href;
  const stopWatchingLocation = watchLocation((href) => {
    if (!isSamePage(shownAt, href)) closePinPopover();
    shownAt = href;
    setFeedbackItems(state.current.feedbackItems);
    // A list row for another route in the fragment reloads nothing, so its
    // comment opens here. Until the first list arrives, that arrival opens it.
    if (pendingChecked) restorePendingFeedback();
  });

  const onFeedbackAdded = () => void loadFeedback();
  window.addEventListener(FEEDBACK_ADDED_EVENT, onFeedbackAdded);

  let destroyed = false;
  document.body.appendChild(host);
  void loadFeedback();
  narrated.offerHeld();
  toolbar.onMounted?.();

  function togglePins() {
    const showPins = !state.current.showPins;
    if (!showPins) closePinPopover();
    pinLayer.setShown(showPins);
    toolbar.setPinsShown(showPins);
    state.set({ showPins });
  }

  function show() {
    if (destroyed || state.current.isVisible) return;
    document.body.appendChild(host);
    state.set({ isVisible: true });
  }

  return {
    show,
    hide() {
      if (destroyed || !state.current.isVisible) return;
      setMode("idle");
      closePinPopover();
      viewer.close();
      list.close();
      host.remove();
      state.set({ isVisible: false });
    },
    get isVisible() {
      return state.current.isVisible;
    },
    startAnnotation() {
      if (destroyed) return;
      show();
      setMode("annotating");
    },
    get feedbackItems() {
      return state.current.feedbackItems;
    },
    togglePins() {
      if (!destroyed) togglePins();
    },
    get showPins() {
      return state.current.showPins;
    },
    subscribe: state.subscribe,
    openComment(item, anchor, onClose) {
      if (destroyed) return () => undefined;
      if (mode !== "idle") setMode("idle");
      openPinPopover(item, anchor);
      pinLayer.setActive(null);
      onCloseElsewhere = onClose;
      return () => {
        if (onCloseElsewhere === onClose) pinPopover.dismiss();
      };
    },
    readDiagnosticTrail: () => recorder?.snapshot(),
    destroy() {
      if (destroyed) return;
      destroyed = true;
      // Dropped first: the teardown below is not a state change to report.
      state.clear();
      state.set({ isVisible: false });
      narrated.destroy();
      setMode("idle");
      closePinPopover();
      viewer.close();
      list.close();
      recorder?.stop();
      recording?.stop();
      stopWatching();
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener(FEEDBACK_ADDED_EVENT, onFeedbackAdded);
      recorder = null;
      stopWatchingLocation();
      pendingTimers.forEach(clearTimeout);
      pinLayer.destroy();
      unguardHost();
      host.remove();
    },
  };
}
