// In production the browser calls the APIs on the site's own origin, under /users_api and
// /activities_api, as with the old app's nginx. The Next server forwards those requests to the API
// services inside the cluster. Read at build time; the defaults are the Kubernetes service names.
const USERS_API_INTERNAL_URL = process.env.USERS_API_INTERNAL_URL || "http://rpl-users-api";
const ACTIVITIES_API_INTERNAL_URL = process.env.ACTIVITIES_API_INTERNAL_URL || "http://rpl-activities-api";

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Off so nothing can hold back the submission status stream (SSE): compressing text/event-stream
  // can delay events until the stream ends.
  compress: false,
  async rewrites() {
    return [
      { source: "/users_api/:path*", destination: `${USERS_API_INTERNAL_URL}/api/v3/:path*` },
      { source: "/activities_api/:path*", destination: `${ACTIVITIES_API_INTERNAL_URL}/api/v3/:path*` },
    ];
  },
  // The addresses in the emails the API sends, which are the old app's. The token in the query is kept.
  async redirects() {
    return [
      { source: "/user/validateEmail", destination: "/user/validate-email", permanent: false },
      { source: "/user/changePassword", destination: "/user/change-password", permanent: false },
      { source: "/course/:id(\\d+)", destination: "/courses/:id/activities", permanent: false },
      // Pages of the old app, for bookmarks and links in the courses' materials.
      { source: "/courses/:id(\\d+)", destination: "/courses/:id/activities", permanent: false },
      { source: "/courses/:id(\\d+)/activities/:activity(\\d+)/edit/correction", destination: "/courses/:id/activities/:activity/edit", permanent: false },
      { source: "/forgotPassword", destination: "/forgot-password", permanent: false },
    ];
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "cdn.jsdelivr.net" },
    ],
  },
  experimental: {
    // Cloning a big course takes more than the 30 seconds that Next waits by default. The same time as
    // in kubernetes/services/backend-config.yaml, and more than the users API waits for the clone.
    proxyTimeout: 130_000,
    workerThreads: false,
    cpus: 1,
  },
};

export default nextConfig;
