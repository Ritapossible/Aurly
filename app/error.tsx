"use client";

import { useEffect } from "react";
import Link from "next/link";

/** Shown if a page fails to render. Nothing here touches funds: trades are signed in the wallet. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="status-page">
      <p className="eyebrow">Something went wrong</p>
      <h1 className="status-title">This page didn&apos;t load.</h1>
      <p className="status-text">
        Your wallet and your gold aren&apos;t affected: nothing moves unless you sign it. Try again in a moment.
      </p>
      <div className="status-actions">
        <button type="button" className="button button-primary" onClick={reset}>
          Try again
        </button>
        <Link className="button button-outline" href="/">
          Back to Aurly
        </Link>
      </div>
    </main>
  );
}
