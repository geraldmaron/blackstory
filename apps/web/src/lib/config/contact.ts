/**
 * The one place a published contact address is decided.
 *
 * All public surfaces read from these constants so changing an address in one place cannot
 * drift out of sync with another. Defaults come from `@repo/config` (`CONTACTS`), and remain
 * environment-overridable through `SUPPORT_CONTACT`, `SECURITY_TXT_CONTACT`,
 * `CORRECTIONS_CONTACT`, and `INFO_CONTACT`.
 */
import { CONTACTS } from '@repo/config';

/** General support, privacy and accessibility contact. Published on /support, /privacy, and /terms. */
export const SUPPORT_CONTACT: string = process.env.SUPPORT_CONTACT?.trim() || CONTACTS.gerald;

/** RFC 9116 security contact. Published in /.well-known/security.txt. */
export const SECURITY_CONTACT: string =
  process.env.SECURITY_TXT_CONTACT?.trim() || CONTACTS.security;

/** Corrections, living-person, and takedown contact. */
export const CORRECTIONS_CONTACT: string =
  process.env.CORRECTIONS_CONTACT?.trim() || CONTACTS.corrections;

/** General archive inquiries contact. */
export const INFO_CONTACT: string = process.env.INFO_CONTACT?.trim() || CONTACTS.info;
