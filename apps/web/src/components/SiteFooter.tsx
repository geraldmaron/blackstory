/**
 * Public site footer: plain, useful navigation on the table's ground (paper in the light theme,
 * ink in the dark one), closing on a hairline rule over the legal row.
 *
 * The lockup and one sentence (the site's AI disclosure) on top, then four groups of destination
 * links under small text headings (Explore & Reference, Data & Read, About, Take part). No slogan
 * and no card: the page's own display line is the last big thing a reader sees. The legal row
 * carries copyright, the policy pages, the maker credit and staff sign-in.
 */

import Link from 'next/link';
import React from 'react';
import { BRAND_ASSETS, PRODUCT_NAME } from '@repo/config';
import { ShellWordmark } from '@repo/ui';
import { footerColumns, policyLinks } from '../lib/nav/destination-registry';
import { MakerCredit } from './MakerCredit';
import { DestinationIcon } from './patterns/DestinationIcon';

void React;

export function SiteFooter({ night = false }: { readonly night?: boolean } = {}) {
  const year = new Date().getFullYear();
  // Derived from the destination registry, not authored here. The hand-written list is why this
  // footer went on linking `/history` for months after that route became a redirect — every page
  // on the site shipped a link into a 308. A route now joins the footer by having a group.
  const columns = footerColumns();

  return (
    <footer
      className="ds-shell-footer"
      data-ground="ink"
      data-ground-fixed={night ? '' : undefined}
    >
      <div className="ds-shell-footer__inner">
        <div className="ds-shell-footer__top">
          <div className="ds-shell-footer__mast">
            <Link
              className="ds-shell-footer__brand ds-shell-wordmark"
              href="/"
              prefetch={false}
              aria-label={`${PRODUCT_NAME}, home`}
            >
              <ShellWordmark lockup={BRAND_ASSETS.lockup} />
            </Link>
            {/* The one place the site says AI is part of the research and the checking. Record
                pages carry no per-record note about it; this line, the FAQ and the methodology
                say it for every page. */}
            <p className="ds-shell-footer__note">
              AI helps with the research, drafting and checking here.
            </p>
          </div>

          <nav aria-label="Footer" className="ds-shell-footer__columns">
            {columns.map((column, index) => (
              <div key={column.title} className="ds-shell-footer__column">
                <p className="ds-shell-footer__column-title" id={`footer-column-${index}`}>
                  {column.title}
                </p>
                <ul className="ds-shell-footer__links" aria-labelledby={`footer-column-${index}`}>
                  {column.items.map((item) => (
                    <li key={item.href}>
                      {/* Footer nav mounts on every route; skip the default viewport prefetch
                          so it doesn't compete with whatever the current page actually needs. */}
                      <Link href={item.href} prefetch={false}>
                        {item.icon === 'memorial' ? (
                          <span className="ds-shell-footer__icon" aria-hidden="true" />
                        ) : (
                          <DestinationIcon id={item.icon} className="ds-shell-footer__icon" />
                        )}
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
      </div>

      <div className="ds-shell-footer__legal">
        <div className="ds-shell-footer__meta-row">
          <p className="ds-shell-footer__meta">
            © {year} {PRODUCT_NAME}
          </p>
          <nav aria-label="Policies" className="ds-shell-footer__policy">
            {policyLinks().map((item) => (
              <Link key={item.href} href={item.href} prefetch={false}>
                {item.label}
              </Link>
            ))}
          </nav>
          <MakerCredit variant="footer" />
          <Link
            className="ds-shell-footer__operator"
            href="/admin/login"
            rel="nofollow"
            prefetch={false}
          >
            Staff sign-in
          </Link>
        </div>
      </div>
    </footer>
  );
}
