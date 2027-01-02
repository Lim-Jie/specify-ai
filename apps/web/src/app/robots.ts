import type { MetadataRoute } from "next";

// AI training crawlers that scrape content for model training, not search
const AI_TRAINING_CRAWLERS = [
  "CCBot",
  "GPTBot",
  "Google-Extended",
  "Bytespider",
  "ClaudeBot",
  "anthropic-ai",
  "Applebot-Extended",
  "Cohere-ai",
  "Diffbot",
  "ImagesiftBot",
  "Omgilibot",
  "Timpibot",
  "img2dataset",
];

// The sign-in pages are left out: a search engine has to read a page to learn
// that it is not to be listed.
const PRIVATE_ROUTES = [
  "/api/",
  "/admin/",
  "/account/",
  "/organization/",
  "/onboarding",
  "/integrations",
  "/home",
  "/inbox",
  "/tickets",
  "/users",
  "/conversations",
  "/console",
  "/usage",
  "/developers",
  "/videos",
  "/settings",
  "/email/",
  "/review/",
  "/testimonial/",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      // Block AI training crawlers entirely
      ...AI_TRAINING_CRAWLERS.map((bot) => ({
        userAgent: bot,
        disallow: ["/"],
      })),
      // Allow search engines and AI search bots (PerplexityBot, ChatGPT-User, etc.)
      {
        userAgent: "*",
        allow: "/",
        disallow: PRIVATE_ROUTES,
      },
    ],
  };
}
