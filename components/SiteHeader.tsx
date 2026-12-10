"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useWallet } from "@solana/wallet-adapter-react";
import { Logo } from "./Logo";

const LINKS = [
  { href: "/#goals", label: "Save for a goal" },
  { href: "/#how", label: "How it works" },
  { href: "/#which-gold", label: "Which gold?" },
  { href: "/proof", label: "Proof" },
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const { publicKey } = useWallet();
  // A full page load, so the shop starts in sample mode wherever the visitor is.
  const sample = !publicKey && (
    <a className="button button-small button-sample" href="/app?demo=1">
      Try without a wallet
    </a>
  );

  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);

  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link href="/" className="site-logo" aria-label="Aurly home" onClick={() => setOpen(false)}>
          <Logo />
        </Link>
        <nav className="site-nav" aria-label="Main">
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href}>
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="site-actions">
          <span className="site-sample">{sample}</span>
          <Link className="button button-small button-primary" href="/app">
            Launch app
          </Link>
          <button
            type="button"
            className="menu-button"
            aria-expanded={open}
            aria-controls="site-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((v) => !v)}
          >
            <span />
            <span />
            <span />
          </button>
        </div>
      </div>
      {open && (
        <nav id="site-menu" className="site-menu" aria-label="Menu">
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href} onClick={() => setOpen(false)}>
              {link.label}
            </Link>
          ))}
          <Link href="/app" onClick={() => setOpen(false)}>
            Launch app
          </Link>
          {!publicKey && <a href="/app?demo=1">Try without a wallet</a>}
        </nav>
      )}
    </header>
  );
}
