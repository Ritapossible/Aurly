import Link from "next/link";
import { Footer } from "@/components/Footer";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="status-page">
        <p className="eyebrow">404</p>
        <h1 className="status-title">This page isn&apos;t here.</h1>
        <p className="status-text">The gold is. Head back to the paperclip, or see how every token was checked.</p>
        <div className="status-actions">
          <Link className="button button-primary" href="/">
            Back to Aurly
          </Link>
          <Link className="button button-outline" href="/proof">
            See the proof
          </Link>
        </div>
      </main>
      <Footer />
    </>
  );
}
