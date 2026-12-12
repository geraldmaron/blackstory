/**
 * Root layout for the public BlackStory web application.
 * Loads display + editorial + sans + mono fonts, design-system stylesheet, and app shell.
 * Also wires Add to Home Screen metadata (manifest + Apple web app) without a service worker.
 *
 * Type system per the BlackStory brand kit (brand/tokens/typography.json, binding): Outfit, the
 * wordmark's own face, for headlines/titles/key statements (800 display, 700 headline, 650
 * title), Geist for UI and body, Newsreader for
 * editorial longform, Geist Mono for data/citations. All four are variable faces, so no weight
 * list is passed: next/font serves the axis and the type-scale tokens pick weights off it.
 *
 * Geist ships no italic and Newsreader carries the optical-size axis, which is why `axes` moved
 * from the sans register to the editorial one. An `em` inside a headline still resolves to the
 * editorial italic, which is where real italics live.
 *
 * The lockup art ships as provided and is never retyped beside the symbol. One exception: the
 * home headline's last word sets "BlackStory" in the wordmark's type (owner, 2026-11-16). The
 * art's own face is unknown, so Google Sans Flex, its closest open match, stands in, loaded for
 * that one word only (no preload).
 */
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { Outfit, Geist, Newsreader, Geist_Mono, Google_Sans_Flex } from 'next/font/google';
import { brandOpenGraph, PRODUCT_NAME } from '@repo/config';
import { THEME_BOOTSTRAP_SCRIPT } from '@repo/ui';
import '@repo/ui/styles.css';
import '@fortawesome/fontawesome-svg-core/styles.css';
import '../lib/fontawesome';
import { WebAnalytics } from '../components/analytics/WebAnalytics';
import { SiteShell } from '../components/SiteShell';
import { RouteFocus } from '../components/shell/RouteFocus';
import './shell.css';
import '../components/night/transitions.css';
import '../styles/ui.css';

/** Archive Paper — light canvas / default splash + theme-color. */
const ARCHIVE_PAPER = '#F4EFE5';
/** Black Ink — dark canvas / dark theme-color. */
const BLACK_INK = '#0A0A0A';

const openGraphImage = brandOpenGraph('dark');

/**
 * Nonce CSP requires request rendering so Next can copy the request's nonce onto framework
 * scripts. Keep the layout component synchronous; data loaders retain their explicit caches.
 */
export const dynamic = 'force-dynamic';

/**
 * Theme colors for browser chrome and installed home-screen shell.
 * These are the no-JS values, keyed on prefers-color-scheme; once the shell mounts,
 * syncThemeColorMeta (SiteShellProviders) repaints them from the site theme on every toggle.
 */
export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: ARCHIVE_PAPER },
    { media: '(prefers-color-scheme: dark)', color: BLACK_INK },
  ],
  width: 'device-width',
  initialScale: 1,
};

const displayFace = Outfit({
  subsets: ['latin'],
  variable: '--ds-font-display',
  display: 'swap',
});

const sans = Geist({
  subsets: ['latin'],
  variable: '--ds-font-sans',
  display: 'swap',
});

const editorial = Newsreader({
  subsets: ['latin'],
  axes: ['opsz'],
  variable: '--ds-font-editorial',
  display: 'swap',
});

const mono = Geist_Mono({
  subsets: ['latin'],
  variable: '--ds-font-mono',
  display: 'swap',
});

const wordmark = Google_Sans_Flex({
  subsets: ['latin'],
  weight: '500',
  variable: '--ds-font-wordmark',
  display: 'swap',
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3048'),
  applicationName: PRODUCT_NAME,
  title: {
    default: PRODUCT_NAME,
    template: `%s · ${PRODUCT_NAME}`,
  },
  description:
    'Place-connected Black history research with published claims, provenance, and confidence.',
  // Installability + standalone chrome (no service worker; online-first).
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    title: PRODUCT_NAME,
    // Opaque status bar using the page background (Archive Paper / Black Ink via theme).
    statusBarStyle: 'default',
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    // Properly-sized renders from the brand/ kit — see brand.md.
    // `/favicon.ico` covers legacy browser requests that ignore <link rel="icon">.
    icon: [
      { url: '/favicon.ico', sizes: '32x32', type: 'image/x-icon' },
      { url: '/brand/favicon-light-16.png', sizes: '16x16', type: 'image/png' },
      { url: '/brand/favicon-light-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/brand/favicon-light-48.png', sizes: '48x48', type: 'image/png' },
      {
        url: '/brand/favicon-dark-16.png',
        sizes: '16x16',
        type: 'image/png',
        media: '(prefers-color-scheme: dark)',
      },
      {
        url: '/brand/favicon-dark-32.png',
        sizes: '32x32',
        type: 'image/png',
        media: '(prefers-color-scheme: dark)',
      },
      {
        url: '/brand/favicon-dark-48.png',
        sizes: '48x48',
        type: 'image/png',
        media: '(prefers-color-scheme: dark)',
      },
      { url: '/brand/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/brand/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [
      { url: '/brand/apple-touch-icon-light-180.png', sizes: '180x180' },
      {
        url: '/brand/apple-touch-icon-dark-180.png',
        sizes: '180x180',
        media: '(prefers-color-scheme: dark)',
      },
    ],
  },
  openGraph: {
    siteName: PRODUCT_NAME,
    title: PRODUCT_NAME,
    description:
      'Place-connected Black history research with published claims, provenance, and confidence.',
    images: [
      {
        url: openGraphImage,
        width: 1200,
        height: 630,
        alt: 'BlackStory · History, pinned to place.',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: PRODUCT_NAME,
    description:
      'Place-connected Black history research with published claims, provenance, and confidence.',
    images: [openGraphImage],
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      data-scroll-behavior="smooth"
      className={`${displayFace.variable} ${sans.variable} ${editorial.variable} ${mono.variable} ${wordmark.variable}`}
    >
      <head>
        {/*
         * Blocking theme apply before paint — matches ThemeToggle's own read: storage, else dark.
         *
         * Allowed under CSP by a content hash (THEME_BOOTSTRAP_SCRIPT_SHA256 in csp.ts), not a
         * nonce: this file is one of the four the shell resilience test (see
         * command-bar-search.test.tsx, "awaits no data") forbids from awaiting anything, because
         * an async root layout is a page-level throw no error boundary below it can catch. A
         * nonce means `await headers()`; a hash needs neither, and CSP3's 'strict-dynamic'
         * accepts a matching hash exactly as it would a nonce. If THEME_BOOTSTRAP_SCRIPT's source
         * ever changes, THEME_BOOTSTRAP_SCRIPT_SHA256 must be recomputed too — a drift there
         * fails CSP silently, and web-security.test.ts guards it for that reason.
         */}
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP_SCRIPT }} />
      </head>
      <body>
        <RouteFocus />
        <a className="ds-skip-link" href="#main">
          Skip to main content
        </a>
        <SiteShell>{children}</SiteShell>
        <WebAnalytics />
      </body>
    </html>
  );
}
