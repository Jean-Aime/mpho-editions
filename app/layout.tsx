import type { Metadata, Viewport } from 'next';
import { Cormorant_Garamond } from 'next/font/google';
import './globals.css';

// One display face, one weight, no italic file: italic headings are synthesised
// by the browser, which keeps ~110 KB of webfonts off the Slow 3G critical path.
const serif = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['300'],
  variable: '--font-serif',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:5175'),
  title: 'Ikirezi — Sanctuary in the Mist',
  description:
    'A nine-villa private lodge at the edge of Rwanda’s Volcanoes National Park, reached through primary montane forest.',
  openGraph: {
    title: 'Ikirezi — Sanctuary in the Mist',
    description:
      'A nine-villa private lodge at the edge of Rwanda’s Volcanoes National Park, reached through primary montane forest.',
    type: 'website',
  },
};

export const viewport: Viewport = {
  themeColor: '#050505',
  colorScheme: 'dark',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={serif.variable}>
      <body className="bg-ink font-sans text-ivory antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-gold focus:px-4 focus:py-2 focus:text-ink"
        >
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
