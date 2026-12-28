import type { Metadata } from 'next';
import { Schibsted_Grotesk } from 'next/font/google';
import Link from 'next/link';
import { Nav } from '@/components/Nav';
import './globals.css';

const type = Schibsted_Grotesk({ subsets: ['latin'], variable: '--type' });

export const metadata: Metadata = {
  title: { default: 'Flowglass: Bitcoin measured as money', template: '%s | Flowglass' },
  description: 'What Bitcoin pays, what it risks, who holds it and where the money is flowing, from public filings and open data.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={type.variable}>
      <body>
        <a className="skip" href="#main">Skip to the charts</a>
        <header>
          <Link href="/" className="brand">
            <svg width="22" height="28" viewBox="0 0 22 28" aria-hidden="true">
              <path d="M2 2h18c0 6-7 8-7 12s7 6 7 12H2c0-6 7-8 7-12S2 8 2 2Z" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" />
              <path d="M5 24c1-4 6-4.5 6-8 0 3.5 5 4 6 8Z" fill="#DB6A00" />
            </svg>
            Flowglass
          </Link>
          <Nav />
        </header>
        <main id="main">{children}</main>
        <footer>
          <p>Flowglass measures Bitcoin as money. It is not financial advice.</p>
          <p>Bitcoin network and price data from <a href="https://coinmetrics.io/community-network-data/">Coin Metrics</a>, <a href="https://creativecommons.org/licenses/by-nc/4.0/">CC BY-NC 4.0</a>. <Link href="/methods">How every number is made</Link></p>
        </footer>
      </body>
    </html>
  );
}
