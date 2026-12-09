"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";

export function WalletButton() {
  const { publicKey, disconnect, connecting } = useWallet();
  const { setVisible } = useWalletModal();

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
