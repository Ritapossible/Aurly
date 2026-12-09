import type { Metadata, Viewport } from "next";
import { Providers } from "@/components/Providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "A paperclip of gold",
  description: "Own a real paperclip of gold on Solana, ten dollars at a time.",
  openGraph: {
    title: "A paperclip of gold",
    description: "Own a real paperclip of gold on Solana, ten dollars at a time.",
  },
};

export const viewport: Viewport = {
  themeColor: "#f7f4ee",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
