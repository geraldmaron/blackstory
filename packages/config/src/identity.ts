/**
 * Product and infra identity constants.
 *
 * User-visible product name lives here. Code package scope, CSS prefix, and
 * env prefix are brand-agnostic so a product rename does not require a
 * monorepo rewrite. GCP project ids that cannot change are documented as
 * legacy immutable values.
 */

/** User-facing product name (copy, metadata, JSON-LD). */
export const PRODUCT_NAME = 'BlackStory' as const;

/** Canonical published contact addresses for BlackStory. */
export const CONTACTS = {
  gerald: 'gerald@blackstory.app',
  info: 'info@blackstory.app',
  corrections: 'corrections@blackstory.app',
  support: 'support@blackstory.app',
  security: 'security@blackstory.app',
} as const;

/** Stable npm scope — never rename for product rebrands. */
export const PACKAGE_SCOPE = '@repo' as const;

/** Stable design-system class/token prefix — never rename for product rebrands. */
export const DESIGN_TOKEN_PREFIX = 'ds' as const;

/** Stable application env prefix — never rename for product rebrands. */
export const APP_ENV_PREFIX = 'APP' as const;

/**
 * Optional GCP deployment project id. Immutable (GCP constraint).
 * Display names and labels may say BlackStory; this id does not change.
 */
export const GCP_PROJECT_ID_PROD = 'black-book-efaaf' as const;

export type BrandTheme = 'light' | 'dark';

/** Role-based public brand asset paths (not product-prefixed filenames). */
export const BRAND_ASSETS = {
  lockup: {
    light: '/brand/lockup-light.png',
    dark: '/brand/lockup-dark.png',
  },
  symbol: {
    light: '/brand/symbol-light.png',
    dark: '/brand/symbol-dark.png',
  },
  /** The same marks as vectors (brand/vector), for anything shown larger than the PNGs. */
  vector: {
    lockup: { light: '/brand/lockup-light.svg', dark: '/brand/lockup-dark.svg' },
    /** The lockup cropped to its ink, with no margin of its own. */
    lockupTight: { light: '/brand/lockup-tight-light.svg', dark: '/brand/lockup-tight-dark.svg' },
    symbol: { light: '/brand/symbol-light.svg', dark: '/brand/symbol-dark.svg' },
  },
  // Opaque 1200×630 composites (no alpha). `v=` busts scraper caches when the
  // asset is regenerated — iMessage / Slack keep stale previews otherwise.
  openGraph: {
    light: '/brand/open-graph-light-1200x630.png?v=20261124',
    dark: '/brand/open-graph-dark-1200x630.png?v=20261124',
  },
  favicon: {
    light: {
      16: '/brand/favicon-light-16.png',
      32: '/brand/favicon-light-32.png',
      48: '/brand/favicon-light-48.png',
    },
    dark: {
      16: '/brand/favicon-dark-16.png',
      32: '/brand/favicon-dark-32.png',
      48: '/brand/favicon-dark-48.png',
    },
  },
  appleTouchIcon: {
    light: '/brand/apple-touch-icon-light-180.png',
    dark: '/brand/apple-touch-icon-dark-180.png',
  },
  /** Opaque home-screen / install icons (Archive Paper canvas; see manifest.webmanifest). */
  installIcon: {
    192: '/brand/icon-192.png',
    512: '/brand/icon-512.png',
    maskable512: '/brand/icon-maskable-512.png',
  },
} as const;

export function brandLockup(theme: BrandTheme): string {
  return BRAND_ASSETS.lockup[theme];
}

export function brandSymbol(theme: BrandTheme): string {
  return BRAND_ASSETS.symbol[theme];
}

export function brandOpenGraph(theme: BrandTheme): string {
  return BRAND_ASSETS.openGraph[theme];
}

/**
 * Personal maker attribution (not BlackStory product brand). Mark paths follow the
 * same light/dark theme contract as BRAND_ASSETS: light = ink on paper, dark = paper on ink.
 */
export const MAKER = {
  name: 'Gerald Dagher',
  url: 'https://geralddagher.com',
  mark: {
    light: '/maker/gd-mark-light.png',
    dark: '/maker/gd-mark-dark.png',
  },
} as const;

/**
 * Bookshop.org affiliate / referral id used in `/books` purchase links
 * (`https://bookshop.org/a/{id}/{isbn13}`). Confirm in the Bookshop affiliate
 * dashboard that this matches the numeric or vanity id assigned to the account.
 */
export const BOOKSHOP_AFFILIATE_ID = 'gerald69' as const;

export function makerMark(theme: BrandTheme): string {
  return MAKER.mark[theme];
}
