/**
 * The desktop main menu: each section is a link to its main page; sections with a panel add a
 * disclosure button beside the label. A panel opens on hover and on the
 * button (the keyboard and touch path), so Tab passes the closed panels. Escape closes it and returns focus to the button, focus
 * leaving closes it, only one is open at a time, and a route change closes it. The disclosure
 * pattern, not an ARIA menu: the panel is a plain list of links.
 */
'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faChevronDown } from '@fortawesome/free-solid-svg-icons';
import { NAV_SECTIONS, navSectionFor, type NavSection } from '../../lib/nav/destination-registry';
import { DestinationIcon } from '../patterns/DestinationIcon';

void React;

export function PrimaryMenu({ pathname }: { readonly pathname: string }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const current = navSectionFor(pathname)?.id;

  useEffect(() => {
    setOpenId(null);
  }, [pathname]);

  const item = (section: NavSection) => {
    const open = openId === section.id;
    const panelId = `menu-panel-${section.id}`;
    const hasPanel = section.items.length > 0;
    return (
      <li
        key={section.id}
        className="ds-menu__item"
        data-open={open ? '' : undefined}
        onPointerEnter={(event) => {
          if (hasPanel && event.pointerType === 'mouse') setOpenId(section.id);
        }}
        onPointerLeave={(event) => {
          if (event.pointerType === 'mouse') setOpenId((id) => (id === section.id ? null : id));
        }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) {
            setOpenId((id) => (id === section.id ? null : id));
          }
        }}
        onKeyDown={(event) => {
          if (event.key !== 'Escape' || !open) return;
          event.stopPropagation();
          setOpenId(null);
          event.currentTarget.querySelector<HTMLButtonElement>('.ds-menu__toggle')?.focus();
        }}
      >
        <Link
          className={
            section.id === 'memorial'
              ? 'ds-tabs__tab ds-menu__link ds-menu__link--quiet'
              : 'ds-tabs__tab ds-menu__link'
          }
          href={section.href}
          aria-current={current === section.id ? 'page' : undefined}
          data-has-panel={hasPanel ? '' : undefined}
        >
          <span className="ds-destination-label">
            {section.id === 'memorial' ? null : <DestinationIcon id={section.icon} />}
            {section.label}
          </span>
        </Link>
        {hasPanel ? (
          <>
            <button
              type="button"
              className="ds-menu__toggle"
              aria-expanded={open}
              aria-controls={panelId}
              aria-label={`${section.label} pages`}
              onClick={() => setOpenId(open ? null : section.id)}
            >
              <FontAwesomeIcon
                icon={faChevronDown}
                className="ds-menu__chevron"
                aria-hidden="true"
              />
            </button>
            <ul id={panelId} className="ds-menu__panel">
              {section.items.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={pathname === link.href.split('?')[0] ? 'page' : undefined}
                  >
                    <DestinationIcon id={link.icon} />
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </li>
    );
  };

  return (
    <nav className="ds-bar__tabs" aria-label="Main">
      <ul className="ds-menu__list">{NAV_SECTIONS.map(item)}</ul>
    </nav>
  );
}
