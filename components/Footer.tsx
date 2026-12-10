import Link from "next/link";
import { ATTRIBUTION } from "@/lib/constants";
import { Logo } from "./Logo";

const REPO = "https://github.com/Ritapossible/Aurly";

export function Footer() {
  return (
    <footer className="footer">
      <div className="footer-columns">
        <div className="footer-brand">
          <Logo size={28} />
          <p>Real gold, one paperclip at a time.</p>
        </div>
        <div>
          <p className="footer-heading">Shop</p>
          <Link href="/">Fill a paperclip</Link>
          <Link href="/#which-gold">Which gold?</Link>
          <Link href="/#how">How it works</Link>
          <Link href="/#goals">Save for a goal</Link>
          <Link href="/app?demo=1">See an example</Link>
          <Link href="/#faq">Questions</Link>
        </div>
        <div>
          <p className="footer-heading">Proof</p>
          <Link href="/proof">Live log and trades</Link>
          <a href={`${REPO}#for-judges-check-it-in-5-minutes`} target="_blank" rel="noreferrer">
            Check it yourself
          </a>
        </div>
        <div>
          <p className="footer-heading">Data</p>
          <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">
            {ATTRIBUTION}
          </a>
          <a href="https://jup.ag" target="_blank" rel="noreferrer">
            Routing by Jupiter
          </a>
          <a href="https://solana.com" target="_blank" rel="noreferrer">
            Settled on Solana
          </a>
        </div>
        <div>
          <p className="footer-heading">Code</p>
          <a href={REPO} target="_blank" rel="noreferrer">
            GitHub
          </a>
          <a href={`${REPO}/blob/main/docs/API.md`} target="_blank" rel="noreferrer">
            API
          </a>
        </div>
      </div>
      <div className="footer-bottom">
        <p>
          Not investment advice. Tokenized gold may not be offered where you live; check the issuer&apos;s terms. Aurly
          never holds your money: every trade goes from your wallet to your wallet.
        </p>
      </div>
    </footer>
  );
}
