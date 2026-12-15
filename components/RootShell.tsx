import type { Metadata } from "next";
import NavProgress from '@/components/NavProgress';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import { Analytics } from "@vercel/analytics/next";
import { Geist, Geist_Mono } from "next/font/google";
import "@/app/globals.css";
import { ORG_LD, SITE_LD } from "@/lib/schema";

// One shell for every root layout. The site has one root layout per language
// (app/(en)/layout.tsx, app/ko, app/ru, app/vi, app/zh) only so that the
// server-rendered <html lang> is right for each locale without reading the
// request (headers()/cookies() in a root layout would turn every static/ISR
// route dynamic). Everything else about the shell is identical.

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const ROOT_METADATA: Metadata = {
  metadataBase: new URL('https://danangmls.com'),
  // Google Search Console ownership (URL-prefix property, added 2026-09-05).
  // Domain-property verification needs a DNS record and danangmls.com's DNS is at
  // GoDaddy, so the site verifies itself via this tag instead. Do not remove.
  verification: { google: 'pxDSbluZtT6JUuwXNPyEcvrQOuoqv7qDI5GnUEh6Y0w' },
  title: {
    default: 'DanangMLS — Houses for Rent & Sale in Da Nang, Vietnam',
    template: '%s — DanangMLS',
  },
  description: 'Browse houses, apartments, and villas for rent and for sale in Da Nang and Hoi An, Vietnam. Updated daily from live listings.',
  openGraph: {
    siteName: 'DanangMLS',
    locale: 'en_US',
    type: 'website',
    // Site-wide default. Listing pages override this with the property photo;
    // without it every non-listing share rendered an empty large-image card,
    // because twitter.card below promises one.
    images: [{
      url: '/og-default.jpg',
      width: 1200,
      height: 630,
      alt: 'DanangMLS — houses and apartments for rent and sale in Da Nang, Vietnam',
    }],
  },
  twitter: {
    card: 'summary_large_image',
    images: ['/og-default.jpg'],
  },
};

export default function RootShell({ lang, children }: { lang: string; children: React.ReactNode }) {
  return (
    <html
      lang={lang}
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ORG_LD) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(SITE_LD) }} />
        {/* Header and footer live here, not in each page, so moving between
            routes swaps only the middle of the screen — the chrome never
            unmounts, never repaints, and never flashes. */}
        <NavProgress />
        <SiteHeader />
        {children}
        <SiteFooter />
        {/* Cookieless, first-party — no consent banner needed, not ad-blocked.
            GA4 deferred until a consent banner exists. */}
        <Analytics />
      </body>
    </html>
  );
}
