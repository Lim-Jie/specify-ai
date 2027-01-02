import process from "node:process";

/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ["@workspace/ui"],
  typedRoutes: true,
  env: {
    // Without a public bucket or CDN URL, avatars and logos are read through
    // the app's storage route, which works for every provider.
    NEXT_PUBLIC_STORAGE_BASE_URL:
      process.env.NEXT_PUBLIC_STORAGE_BASE_URL ||
      `/api/storage/${
        process.env.STORAGE_BUCKET_NAME ||
        // Local storage ignores it, see getStorageBucket().
        (process.env.STORAGE_PROVIDER !== "local" &&
          process.env.AWS_BUCKET_NAME) ||
        "uploads"
      }`,
  },

  experimental: {
    agentUpgrade: "latest",
    authInterrupts: true,
    // What Next.js keeps of a body for a route behind `proxy.ts`; it cuts the
    // rest off and tells only the server log. Above the largest body of those
    // routes, so the route sees that a body is too large and says so.
    proxyClientMaxBodySize: 15 * 1024 * 1024,
  },

  async redirects() {
    return [
      // There is no public site: the login sends a signed-in user on to Home.
      { source: "/", destination: "/login", permanent: false },
      { source: "/reviewers", destination: "/users", permanent: true },
      // The Developer docs are a section of Settings.
      {
        source: "/developers",
        destination: "/settings/developers/cloud",
        permanent: true,
      },
      {
        source: "/developers/:guide",
        destination: "/settings/developers/:guide",
        permanent: true,
      },
      // The Task board is hidden for now. Home opens the same links, such as
      // `?feedbackId=` from an email. Temporary, so no browser remembers it.
      { source: "/inbox", destination: "/home", permanent: false },
    ];
  },

  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
        ],
      },
      {
        // A header set here replaces the route's own, and the player document
        // sends no referrer (ADR-0023).
        source: "/:path((?!recording-player$).*)",
        headers: [
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
        ],
      },
    ];
  },

  images: {
    // No page renders next/image, so `/_next/image` answers 404 instead of
    // fetching and decoding files from other hosts for anyone who asks.
    unoptimized: true,
  },
};

export default nextConfig;
