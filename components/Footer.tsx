import { ATTRIBUTION } from "@/lib/constants";

export function Footer() {
  return (
    <footer className="footer">
      <p>
        <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">
          {ATTRIBUTION}
        </a>{" "}
        · Prices and the pick are checked live · <a href="/proof">Proof</a>
      </p>
      <p className="muted">
        Not investment advice. Tokenized gold may not be offered where you live; check the issuer&apos;s terms. Aurly
        never holds your money: every trade goes from your wallet to your wallet.
      </p>
    </footer>
  );
}
