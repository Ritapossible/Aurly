"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { WalletButton } from "./WalletButton";

const LINKS = [
  { href: "/#how", label: "How it works" },
  { href: "/#which-gold", label: "Which gold?" },
  { href: "/proof", label: "Proof" },
];

/** No brand on the first screen: the header carries what the page is, not a logo. */
export function SiteHeader() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);

  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link href="/" className="label site-label" onClick={() => setOpen(false)}>
          [ a paperclip of gold ]
        </Link>
        <nav className="site-nav" aria-label="Main">
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href}>
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="site-actions">
          <WalletButton />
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
          {LINKS.map((link, i) => (
            <Link key={link.href} href={link.href} onClick={() => setOpen(false)}>
              <span className="label">[{String(i + 1).padStart(3, "0")}]</span> {link.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
