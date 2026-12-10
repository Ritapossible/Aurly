"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { WalletReadyState } from "@solana/wallet-adapter-base";
import { useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";

/** True once mounted when this browser has no installed or loadable Solana wallet. */
export function useNoWallet(): boolean {
  const { wallets } = useWallet();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return false;
  return !wallets.some(
    (w) => w.readyState === WalletReadyState.Installed || w.readyState === WalletReadyState.Loadable,
  );
}

export function WalletButton() {
  const { publicKey, disconnect, connecting } = useWallet();
  const { setVisible } = useWalletModal();
  const noWallet = useNoWallet();

  if (!publicKey && noWallet) {
    return (
      <Link href="/#faq-wallet" className="button button-outline button-small" title="No Solana wallet found in this browser">
        Get a wallet
      </Link>
    );
  }
  if (!publicKey) {
    return (
      <button type="button" className="button button-outline button-small" onClick={() => setVisible(true)} disabled={connecting}>
        {connecting ? "Connecting…" : "Connect wallet"}
      </button>
    );
  }
  const key = publicKey.toBase58();
  return (
    <button
      type="button"
      className="button button-outline button-small"
      onClick={() => void disconnect()}
      title="Disconnect this wallet"
    >
      <span className="mono">
        {key.slice(0, 4)}…{key.slice(-4)}
      </span>
      <span className="wallet-disconnect"> · Disconnect</span>
    </button>
  );
}
