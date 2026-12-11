"use client";

import Link from "next/link";
import { useWallet } from "@solana/wallet-adapter-react";
import { Logo } from "./Logo";
import { WalletButton } from "./WalletButton";

export function AppHeader() {
  const { publicKey } = useWallet();
  return (
    <header className="site-header app-header">
      <div className="site-header-inner">
        <Link href="/" className="site-logo" aria-label="Aurly home">
          <Logo />
        </Link>
        <nav className="app-nav" aria-label="App">
          <Link href="/#which-gold">Which gold?</Link>
          <Link href="/proof">Proof</Link>
        </nav>
        <div className="site-actions">
          {!publicKey && (
            <a className="button button-small button-sample app-sample" href="/app?demo=1">
              Try without a wallet
            </a>
          )}
          <WalletButton />
        </div>
      </div>
    </header>
  );
}
