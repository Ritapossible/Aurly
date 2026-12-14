import type { Metadata, Viewport } from "next";
import "@fontsource-variable/space-grotesk";
import "@fontsource-variable/jetbrains-mono";
import { Providers } from "@/components/Providers";
import { ScrollToTop } from "@/components/ScrollToTop";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

const TITLE = "Aurly · Real gold, one paperclip at a time";
const DESCRIPTION =
  "Own real, allocated gold on Solana, a few dollars at a time. Every token called gold is checked first; only the real one gets bought.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: TITLE, template: "%s · Aurly" },
  description: DESCRIPTION,
  applicationName: "Aurly",
  openGraph: {
    type: "website",
    siteName: "Aurly",
    url: SITE_URL,
    title: TITLE,
    description: DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
  },
  appleWebApp: { capable: true, title: "Aurly", statusBarStyle: "black" },
};

export const viewport: Viewport = {
  themeColor: "#000000",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <ScrollToTop />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
