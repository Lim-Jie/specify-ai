import { withoutPageSecrets } from "./diagnostics/page-redactor.js";
import { redactUrl } from "./diagnostics/redact.js";
import { fetchApi } from "./fetch-api.js";
import { readPageRedactor } from "./utils/page-secrets.js";
import type {
  AccessResult,
  CreateFeedbackData,
  CreateFeedbackResponse,
  FeedbackClient,
  FeedbackComment,
  FeedbackListResponse,
  NarratedRecordingUpload,
  NarratedRecordingUploadOptions,
  NarratedRecordingUploadResult,
  RecordingDetails,
  UpdateFeedbackData,
  UpdateFeedbackResponse,
  WidgetConfig,
} from "./types.js";

// The code the widget API answers with when the Plan's capacity is reached.
const RESOURCE_LIMIT_EXCEEDED = "RESOURCE_LIMIT_EXCEEDED";
// And when nobody active in the Project has the PIN.
const INVALID_PIN = "INVALID_PIN";

// What a Reviewer writes and what is read on the page may repeat the secret of
// the page's address. The address is sent with its secret hidden, so the server
// cannot find what repeats it.
const toJson = (data: object) =>
  JSON.stringify(withoutPageSecrets(data, readPageRedactor()));

export type ClientOptions = {
  apiKey: string;
  apiOrigin: string;
};

export class SpecifyClient implements FeedbackClient {
  private apiKey: string;
  private apiOrigin: string;

  constructor(options: ClientOptions) {
    this.apiKey = options.apiKey;
    this.apiOrigin = options.apiOrigin.replace(/\/$/, "");
  }

  private headers(reviewerToken?: string) {
    const h: Record<string, string> = {
      "X-API-Key": this.apiKey,
    };
    if (reviewerToken) {
      h["X-Reviewer-Token"] = reviewerToken;
    }
    return h;
  }

  private async request<T>(path: string, init: RequestInit): Promise<T> {
    const res = await fetchApi(`${this.apiOrigin}${path}`, init);
    if (!res.ok) {
      const body: unknown = await res.json().catch(() => null);
      throw toApiError(res.status, body);
    }
    // 204 No Content
    if (res.status === 204) return undefined as T;
    return res.json() as Promise<T>;
  }

  async getConfig(reviewerToken?: string): Promise<WidgetConfig> {
    return this.request<WidgetConfig>("/api/v1/widget/config", {
      method: "GET",
      headers: this.headers(reviewerToken),
    });
  }

  /**
   * Trades a PIN for the Reviewer token this browser keeps. Never throws: every
   * way it can end has something to say to the Reviewer.
   */
  async openAccess(pin: string): Promise<AccessResult> {
    try {
      const response = await fetchApi(
        `${this.apiOrigin}/api/v1/widget/access`,
        {
          method: "POST",
          headers: { ...this.headers(), "Content-Type": "application/json" },
          body: JSON.stringify({ pin }),
        },
      );
      const body: unknown = await response.json().catch(() => null);
      return toAccessResult(response.status, body);
    } catch {
      return { outcome: "failed" };
    }
  }

  async getFeedback(
    reviewerToken: string,
    url?: string,
  ): Promise<FeedbackListResponse> {
    const query = url ? `?${new URLSearchParams({ url }).toString()}` : "";
    return this.request<FeedbackListResponse>(`/api/v1/feedback${query}`, {
      method: "GET",
      headers: this.headers(reviewerToken),
    });
  }

  async createFeedback(
    data: CreateFeedbackData,
    reviewerToken: string,
    screenshot?: Blob,
    screenshotAfter?: Blob,
  ): Promise<CreateFeedbackResponse> {
    const formData = new FormData();
    formData.append("data", toJson(data));
    if (screenshot) {
      formData.append("screenshot", screenshot, "screenshot.png");
    }
    if (screenshotAfter) {
      formData.append(
        "screenshotAfter",
        screenshotAfter,
        "screenshot-after.png",
      );
    }

    return this.request<CreateFeedbackResponse>("/api/v1/feedback", {
      method: "POST",
      headers: this.headers(reviewerToken),
      body: formData,
    });
  }

  async updateFeedback(
    id: string,
    data: UpdateFeedbackData,
    reviewerToken: string,
  ): Promise<UpdateFeedbackResponse> {
    return this.request<UpdateFeedbackResponse>(`/api/v1/feedback/${id}`, {
      method: "PUT",
      headers: {
        ...this.headers(reviewerToken),
        "Content-Type": "application/json",
      },
      body: toJson(data),
    });
  }

  async deleteFeedback(id: string, reviewerToken: string): Promise<void> {
    return this.request<void>(`/api/v1/feedback/${id}`, {
      method: "DELETE",
      headers: this.headers(reviewerToken),
    });
  }

  async getComments(
    id: string,
    reviewerToken: string,
  ): Promise<FeedbackComment[]> {
    const { comments } = await this.request<{ comments: FeedbackComment[] }>(
      `/api/v1/feedback/${id}/comments`,
      { method: "GET", headers: this.headers(reviewerToken) },
    );
    return comments;
  }

  async addComment(
    id: string,
    body: string,
    reviewerToken: string,
  ): Promise<void> {
    await this.request(`/api/v1/feedback/${id}/comments`, {
      method: "POST",
      headers: {
        ...this.headers(reviewerToken),
        "Content-Type": "application/json",
      },
      body: toJson({ body }),
    });
  }

  async deleteComment(
    id: string,
    commentId: string,
    reviewerToken: string,
  ): Promise<void> {
    return this.request<void>(`/api/v1/feedback/${id}/comments/${commentId}`, {
      method: "DELETE",
      headers: this.headers(reviewerToken),
    });
  }

  async attachScreenshot(
    feedbackId: string,
    screenshot: Blob,
    reviewerToken: string,
  ): Promise<void> {
    const formData = new FormData();
    formData.append("screenshot", screenshot, "screenshot.png");

    await this.request<unknown>(`/api/v1/feedback/${feedbackId}/screenshot`, {
      method: "PUT",
      headers: this.headers(reviewerToken),
      body: formData,
    });
  }

  async attachRecording(
    feedbackId: string,
    recording: Blob,
    details: RecordingDetails,
    reviewerToken: string,
  ): Promise<void> {
    const formData = new FormData();
    formData.append("recording", recording, "recording.gz");
    formData.append("durationMs", String(details.durationMs));
    formData.append("formatVersion", String(details.formatVersion));

    await this.request<void>(`/api/v1/feedback/${feedbackId}/recording`, {
      method: "PUT",
      headers: this.headers(reviewerToken),
      body: formData,
    });
  }

  /**
   * Sends a narrated Recording and its Feedback in one atomic request
   * (ADR-0029). `XMLHttpRequest` rather than `fetch`, which reports no upload
   * progress, except where it would name an address with a secret: there
   * `onProgress` is told null. Never rejects: every ending is a result.
   */
  sendNarratedRecording(
    { recordingId, data, events, audio }: NarratedRecordingUpload,
    reviewerToken: string,
    { onProgress }: NarratedRecordingUploadOptions = {},
  ): Promise<NarratedRecordingUploadResult> {
    const formData = new FormData();
    formData.append("data", toJson(data));
    formData.append("events", events, "events.gz");
    audio.forEach((segment, position) => {
      formData.append("audio", segment, `audio-${position}`);
    });

    const query = new URLSearchParams({ recordingId }).toString();
    const url = `${this.apiOrigin}/api/v1/feedback/narrated-recording?${query}`;

    // `XMLHttpRequest` follows the site's own referrer policy.
    if (redactUrl(window.location.href) !== window.location.href) {
      onProgress?.(null);
      return fetchApi(url, {
        method: "POST",
        headers: this.headers(reviewerToken),
        body: formData,
      })
        .then(async (response) =>
          toNarratedRecordingResult(response.status, await response.text()),
        )
        .catch(() => ({ outcome: "failed", status: 0 }));
    }

    return new Promise((resolve) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", url);
      for (const [name, value] of Object.entries(this.headers(reviewerToken))) {
        xhr.setRequestHeader(name, value);
      }
      if (onProgress) {
        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable && event.total > 0) {
            onProgress(event.loaded / event.total);
          }
        };
      }
      xhr.onload = () =>
        resolve(toNarratedRecordingResult(xhr.status, xhr.responseText));
      xhr.onerror = () => resolve({ outcome: "failed", status: 0 });
      xhr.onabort = () => resolve({ outcome: "failed", status: 0 });
      xhr.ontimeout = () => resolve({ outcome: "failed", status: 0 });
      xhr.send(formData);
    });
  }
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function toNarratedRecordingResult(
  status: number,
  text: string,
): NarratedRecordingUploadResult {
  const body = parseJson(text);
  // 200 answers a retry with the Feedback the first request created.
  if (status === 200 || status === 201) {
    return typeof body === "object" && body !== null && "id" in body
      ? { outcome: "sent", feedback: body as CreateFeedbackResponse }
      : { outcome: "failed", status };
  }
  if (
    status === 403 &&
    typeof body === "object" &&
    body !== null &&
    "code" in body &&
    body.code === RESOURCE_LIMIT_EXCEEDED
  ) {
    return { outcome: "plan-refused" };
  }
  return { outcome: "failed", status };
}

function toAccessResult(status: number, body: unknown): AccessResult {
  if (typeof body !== "object" || body === null) return { outcome: "failed" };
  if (
    status === 200 &&
    "reviewerToken" in body &&
    typeof body.reviewerToken === "string"
  ) {
    return { outcome: "opened", reviewerToken: body.reviewerToken };
  }
  if (status === 429 && "retryAfterSeconds" in body) {
    return {
      outcome: "paused",
      retryAfterSeconds: Number(body.retryAfterSeconds),
    };
  }
  if (status === 403 && "code" in body && body.code === INVALID_PIN) {
    return { outcome: "refused" };
  }
  return {
    outcome: status === 401 || status === 403 ? "unavailable" : "failed",
  };
}

// The error body comes from the network, so its shape is checked rather than trusted.
function toApiError(status: number, body: unknown) {
  if (typeof body !== "object" || body === null) {
    return new ApiError(status, "Request failed");
  }
  const message =
    "error" in body && typeof body.error === "string"
      ? body.error
      : "Request failed";
  const details = "details" in body ? body.details : undefined;
  return new ApiError(status, message, details);
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}
