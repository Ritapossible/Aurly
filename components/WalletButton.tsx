"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";

/** A quiet connect / disconnect control. The first screen carries no brand and no menu. */
export function WalletButton() {
  const { publicKey, disconnect, connecting } = useWallet();
  const { setVisible } = useWalletModal();

  if (!publicKey) {
    return (
      <button type="button" className="ghost" onClick={() => setVisible(true)} disabled={connecting}>
        {connecting ? "Connecting…" : "Connect wallet"}
      </button>
    );
  }
  const short = `${publicKey.toBase58().slice(0, 4)}…${publicKey.toBase58().slice(-4)}`;
  return (
    <button type="button" className="ghost" onClick={() => void disconnect()} title="Disconnect">
      <span className="mono">{short}</span> · Disconnect
    </button>
  );
}
