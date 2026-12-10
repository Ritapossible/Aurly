import type { NextConfig } from "next";

/**
 * Content-Security-Policy for production. Scripts and styles come only from this site (Next.js
 * inlines its bootstrap, hence 'unsafe-inline'); network calls may go to any https/wss host because
 * the wallet and the user's chosen RPC decide those. No framing, plugins or foreign form targets.
 * Development is left without it: the dev server needs eval for fast refresh.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https: wss:",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const isProduction = process.env.NODE_ENV === "production";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Generated images read the share font from node_modules at request time.
  outputFileTracingIncludes: {
    "/share/card": ["./node_modules/@fontsource/space-grotesk/files/space-grotesk-latin-*-normal.woff"],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Frame-Options", value: "DENY" },
          ...(isProduction ? [{ key: "Content-Security-Policy", value: CSP }] : []),
        ],
      },
    ];
  },
};

export default nextConfig;
