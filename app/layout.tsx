import type { Metadata, Viewport } from "next";
import "@fontsource-variable/space-grotesk";
import "@fontsource-variable/jetbrains-mono";
import { Providers } from "@/components/Providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "Aurly · Real gold, one paperclip at a time",
  description: "Own a real paperclip of gold on Solana, ten dollars at a time.",
  openGraph: {
    title: "Aurly · Real gold, one paperclip at a time",
    description: "Own a real paperclip of gold on Solana, ten dollars at a time.",
  },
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
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
