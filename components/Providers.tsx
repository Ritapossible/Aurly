"use client";

import { useMemo, type ReactNode } from "react";
import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import "@/app/wallet-adapter.css";

/**
 * Wallets that implement the Wallet Standard (Phantom, Solflare, Backpack and others) register
 * themselves, so no adapter list is needed.
 */
const PUBLIC_RPC = "https://api.mainnet-beta.solana.com";
const PUBLIC_WS = "wss://api.mainnet-beta.solana.com";

export function Providers({ children }: { children: ReactNode }) {
  // Calls go through Aurly's own /api/rpc relay, so the server's keyed RPC address never ships in
  // page code. Confirmation updates arrive over the public mainnet websocket, which needs no key.
  const endpoint = typeof window === "undefined" ? PUBLIC_RPC : `${window.location.origin}/api/rpc`;
  const wallets = useMemo(() => [], []);
  return (
    <ConnectionProvider endpoint={endpoint} config={{ commitment: "confirmed", wsEndpoint: PUBLIC_WS }}>
      <WalletProvider wallets={wallets} autoConnect>
        <WalletModalProvider>{children}</WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
