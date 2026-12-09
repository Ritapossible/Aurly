/** The public address, for absolute links in previews, the sitemap and robots.txt. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://aurly.vercel.app").replace(/\/$/, "");
