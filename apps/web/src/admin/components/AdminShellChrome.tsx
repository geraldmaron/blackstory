'use client';
/**
 * Flat-matte 6-workspace admin shell built on `@repo/ui/admin` (`@base-ui/react`) and `@repo/ui`.
 * Zero Uber Base Web / Styletron chrome dependencies.
 */
import Link from 'next/link';
import Image from 'next/image';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { BRAND_ASSETS, PRIMARY_NAV } from '@repo/config';
import {
  CommandPalette,
  ThemeToggle,
  useCommandPaletteHotkey,
  type CommandPaletteItem,
} from '@repo/ui';
import { AdminBadge, AdminButton, AdminDrawer, AdminMenu } from '@repo/ui/admin';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faAnglesLeft,
  faAnglesRight,
  faArrowLeft,
  faBars,
  faBookOpen,
  faCircleUser,
  faClipboardList,
  faCompass,
  faDatabase,
  faFileCirclePlus,
  faFileLines,
  faFilter,
  faHeartPulse,
  faImages,
  faInbox,
  faLayerGroup,
  faLink,
  faMagnifyingGlass,
  faMapLocationDot,
  faPenNib,
  faPlus,
  faRightFromBracket,
  faRocket,
  faScroll,
  faShieldHalved,
  faSliders,
  faTags,
  faUserPen,
  type IconDefinition,
} from '@fortawesome/free-solid-svg-icons';
import { useAdminAuth } from '../auth/AdminAuthProvider';
import {
  ADMIN_NAV_GROUPS,
  ADMIN_TOP_LEVEL,
  activeDestination,
  adminPaletteItems,
  type AdminNavIconKey,
  type AdminQueueKey,
} from './admin-nav';
import '../design-system/management.css';

type QueueCounts = Readonly<Partial<Record<AdminQueueKey, number | null>>>;
const COUNT_REFRESH_MS = 120_000;
const COUNT_COOLDOWN_MS = 30_000;
const SIDEBAR_STORAGE_KEY = 'admin:sidebar-collapsed';

let cachedQueueCounts: QueueCounts | null = null;
let cachedQueueCountsAt = 0;

const NAV_ICONS: Record<AdminNavIconKey, IconDefinition> = {
  today: faCompass,
  stories: faPenNib,
  storyReview: faFileLines,
  authors: faUserPen,
  entities: faDatabase,
  sources: faBookOpen,
  citationHealth: faHeartPulse,
  footprint: faMapLocationDot,
  queue: faInbox,
  submissions: faClipboardList,
  graylist: faFilter,
  discovery: faLayerGroup,
  media: faImages,
  tags: faTags,
  releases: faRocket,
  audit: faScroll,
  switches: faSliders,
};

function useQueueCounts(enabled: boolean, getIdToken: () => Promise<string | null>): QueueCounts {
  const [counts, setCounts] = useState<QueueCounts>(() => cachedQueueCounts ?? {});
  useEffect(() => {
    if (!enabled) return;
    let canceled = false;
    let activeController: AbortController | null = null;
    async function refresh(force = false) {
      if (document.visibilityState !== 'visible') return;
      if (
        !force &&
        cachedQueueCounts !== null &&
        Date.now() - cachedQueueCountsAt < COUNT_COOLDOWN_MS
      ) {
        setCounts(cachedQueueCounts);
        return;
      }
      if (activeController) return;
      const controller = new AbortController();
      activeController = controller;
      try {
        const token = await getIdToken();
        if (!token || canceled || controller.signal.aborted) return;
        const response = await fetch('/admin/api/queue-counts', {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (!response.ok || canceled || controller.signal.aborted) return;
        const nextCounts = (await response.json()) as QueueCounts;
        if (canceled || controller.signal.aborted) return;
        cachedQueueCounts = nextCounts;
        cachedQueueCountsAt = Date.now();
        setCounts(nextCounts);
      } catch {
        /* Keep last known counts. */
      } finally {
        if (activeController === controller) {
          activeController = null;
        }
      }
    }
    void refresh(false);
    const timer = setInterval(() => void refresh(true), COUNT_REFRESH_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh(false);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      canceled = true;
      activeController?.abort();
      activeController = null;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [enabled, getIdToken]);
  return counts;
}

/** Live multi-object search results for ⌘K, debounced and aborted on new keystrokes. */
function useLiveAdminSearch(
  open: boolean,
  query: string,
  enabled: boolean,
  getIdToken: () => Promise<string | null>,
): { readonly items: readonly CommandPaletteItem[]; readonly loading: boolean } {
  const [items, setItems] = useState<readonly CommandPaletteItem[]>([]);
  const [loading, setLoading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    abortRef.current?.abort();
    const trimmed = query.trim();
    if (!open || !enabled || trimmed.length < 2) {
      setItems([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const controller = new AbortController();
    abortRef.current = controller;
    const timer = setTimeout(async () => {
      try {
        const token = await getIdToken();
        if (!token || controller.signal.aborted) {
          setLoading(false);
          return;
        }
        const response = await fetch(`/admin/api/search?q=${encodeURIComponent(trimmed)}`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (!response.ok || controller.signal.aborted) {
          setItems([]);
          setLoading(false);
          return;
        }
        const body = (await response.json()) as { items?: CommandPaletteItem[] };
        if (!controller.signal.aborted) {
          setItems(body.items ?? []);
          setLoading(false);
        }
      } catch {
        if (!controller.signal.aborted) {
          setItems([]);
          setLoading(false);
        }
      }
    }, 160);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, query, enabled, getIdToken]);

  return { items, loading };
}

function currentLocation(pathname: string): { group: string | null; label: string } | null {
  const href = activeDestination(pathname);
  if (!href) return null;
  const top = ADMIN_TOP_LEVEL.find((destination) => destination.href === href);
  if (top) return { group: null, label: top.label };
  for (const group of ADMIN_NAV_GROUPS) {
    const found = group.destinations.find((destination) => destination.href === href);
    if (found) return { group: group.label, label: found.label };
  }
  return null;
}

export function AdminShellChrome({ children }: { readonly children: React.ReactNode }) {
  const pathname = usePathname() || '/admin';
  const router = useRouter();
  const embedded = pathname.endsWith('/preview/embed');
  const { email, role, signOut, user, ready, getIdToken } = useAdminAuth();
  const counts = useQueueCounts(ready && !!user, getIdToken);

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState('');
  const [navigationOpen, setNavigationOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true');
    } catch {
      /* Ignore storage errors. */
    }
  }, []);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        /* Ignore storage errors. */
      }
      return next;
    });
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key === '\\') {
        event.preventDefault();
        toggleCollapsed();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggleCollapsed]);

  const openPalette = useCallback(() => setPaletteOpen(true), []);
  useCommandPaletteHotkey(openPalette);

  const liveSearch = useLiveAdminSearch(paletteOpen, paletteQuery, ready && !!user, getIdToken);

  const login = pathname.startsWith('/admin/login');
  const activeHref = activeDestination(pathname);
  const location = currentLocation(pathname);

  const paletteItems = useMemo(() => {
    const extras = PRIMARY_NAV.map((item) => ({
      ...item,
      label: `${item.label} (public)`,
      group: 'Public site',
    }));
    return adminPaletteItems(extras);
  }, []);

  const createMenuGroups = useMemo(
    () => [
      {
        id: 'editorial',
        label: 'Editorial',
        items: [
          {
            id: 'new-story',
            label: 'New story or article',
            description: 'Open BlackStory Studio with a fresh draft',
            icon: <FontAwesomeIcon icon={faPenNib} aria-hidden="true" />,
            onSelect: () => router.push('/admin/stories/new'),
          },
          {
            id: 'new-author',
            label: 'Author profile',
            description: 'Add or update a byline and biography',
            icon: <FontAwesomeIcon icon={faUserPen} aria-hidden="true" />,
            onSelect: () => router.push('/admin/stories/contributors'),
          },
        ],
      },
      {
        id: 'intake',
        label: 'Archive & intake',
        items: [
          {
            id: 'quick-add',
            label: 'Quick add URL lead',
            description: 'Fetch a source URL into a draft research case',
            icon: <FontAwesomeIcon icon={faLink} aria-hidden="true" />,
            onSelect: () => router.push('/admin/quick-add'),
          },
          {
            id: 'attach-evidence',
            label: 'Attach evidence to case',
            description: 'Queue a cited excerpt against a research case',
            icon: <FontAwesomeIcon icon={faFileCirclePlus} aria-hidden="true" />,
            onSelect: () => router.push('/admin/evidence'),
          },
        ],
      },
      {
        id: 'assets',
        label: 'Assets & taxonomy',
        items: [
          {
            id: 'media-library',
            label: 'Media & rights library',
            description: 'Browse or manage reusable images and audio',
            icon: <FontAwesomeIcon icon={faImages} aria-hidden="true" />,
            onSelect: () => router.push('/admin/media'),
          },
          {
            id: 'tags-manager',
            label: 'Tags & topics',
            description: 'Inspect or organize canonical archive tags',
            icon: <FontAwesomeIcon icon={faTags} aria-hidden="true" />,
            onSelect: () => router.push('/admin/tags'),
          },
        ],
      },
    ],
    [router],
  );

  const accountMenuGroups = useMemo(
    () => [
      {
        id: 'profile',
        label: email ?? 'Signed in',
        items: [
          {
            id: 'my-author-profile',
            label: 'My author profile',
            description: 'Manage your public bio and byline link',
            icon: <FontAwesomeIcon icon={faUserPen} aria-hidden="true" />,
            onSelect: () => router.push('/admin/stories/contributors'),
          },
          {
            id: 'public-site',
            label: 'Open public site',
            description: 'View BlackStory as readers see it',
            icon: <FontAwesomeIcon icon={faArrowLeft} aria-hidden="true" />,
            onSelect: () => router.push('/stories'),
          },
        ],
      },
      {
        id: 'session',
        items: [
          {
            id: 'sign-out',
            label: 'Sign out',
            danger: true,
            icon: <FontAwesomeIcon icon={faRightFromBracket} aria-hidden="true" />,
            onSelect: () => {
              cachedQueueCounts = null;
              cachedQueueCountsAt = 0;
              void signOut().then(() => router.replace('/admin/login'));
            },
          },
        ],
      },
    ],
    [email, router, signOut],
  );

  const renderNav = (compact: boolean, onNavigate?: () => void) => (
    <nav className="admin-nav" aria-label="Workspace navigation">
      <ul className="admin-nav__list">
        {ADMIN_TOP_LEVEL.map((destination) => {
          const active = activeHref === destination.href;
          return (
            <li key={destination.href}>
              <Link
                href={destination.href}
                className={`admin-nav__link${active ? ' is-active' : ''}`}
                aria-current={active ? 'page' : undefined}
                title={compact ? destination.label : undefined}
                {...(onNavigate ? { onClick: onNavigate } : {})}
              >
                <FontAwesomeIcon
                  icon={NAV_ICONS[destination.icon]}
                  className="admin-nav__icon"
                  aria-hidden="true"
                />
                {!compact ? <span className="admin-nav__text">{destination.label}</span> : null}
              </Link>
            </li>
          );
        })}
      </ul>

      {ADMIN_NAV_GROUPS.map((group) => (
        <div key={group.id} className="admin-nav__group">
          {!compact ? (
            <p className="admin-nav__group-label">{group.label}</p>
          ) : (
            <hr className="admin-nav__rule" />
          )}
          <ul className="admin-nav__list">
            {group.destinations.map((destination) => {
              const active = activeHref === destination.href;
              const queueSize = destination.queue ? counts[destination.queue] : undefined;
              const hasBadge = typeof queueSize === 'number' && queueSize > 0;
              return (
                <li key={destination.href}>
                  <Link
                    href={destination.href}
                    className={`admin-nav__link${active ? ' is-active' : ''}`}
                    aria-current={active ? 'page' : undefined}
                    title={
                      compact
                        ? hasBadge
                          ? `${destination.label} (${queueSize})`
                          : destination.label
                        : undefined
                    }
                    {...(onNavigate ? { onClick: onNavigate } : {})}
                  >
                    <FontAwesomeIcon
                      icon={NAV_ICONS[destination.icon]}
                      className="admin-nav__icon"
                      aria-hidden="true"
                    />
                    {!compact ? (
                      <>
                        <span className="admin-nav__text">{destination.label}</span>
                        {hasBadge ? (
                          <AdminBadge
                            tone={active ? 'accent' : 'default'}
                            aria-label={`${queueSize} pending`}
                          >
                            {queueSize.toLocaleString()}
                          </AdminBadge>
                        ) : null}
                      </>
                    ) : hasBadge ? (
                      <span className="admin-nav__dot" aria-label={`${queueSize} pending`} />
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  const brand = (compact = false, onObsidian = false) => (
    <Link
      href="/admin"
      className={`admin-base-brand${compact ? ' admin-base-brand--compact' : ''}${
        onObsidian ? ' admin-base-brand--obsidian' : ''
      }`}
      aria-label="BlackStory administration"
    >
      {compact ? (
        onObsidian ? (
          <Image
            src={BRAND_ASSETS.symbol.dark}
            alt="BlackStory"
            unoptimized
            loading="eager"
            width={40}
            height={40}
            style={{ width: 28, height: 28 }}
          />
        ) : (
          <>
            <Image
              className="admin-base-brand__light"
              src={BRAND_ASSETS.symbol.light}
              alt="BlackStory"
              unoptimized
              loading="eager"
              width={40}
              height={40}
              style={{ width: 28, height: 28 }}
            />
            <Image
              className="admin-base-brand__dark"
              src={BRAND_ASSETS.symbol.dark}
              alt="BlackStory"
              unoptimized
              loading="eager"
              width={40}
              height={40}
              style={{ width: 28, height: 28 }}
            />
          </>
        )
      ) : onObsidian ? (
        <Image
          src={BRAND_ASSETS.lockup.dark}
          alt="BlackStory"
          unoptimized
          loading="eager"
          width={800}
          height={450}
          style={{ width: 152, height: 'auto' }}
        />
      ) : (
        <>
          <Image
            className="admin-base-brand__light"
            src={BRAND_ASSETS.lockup.light}
            alt="BlackStory"
            unoptimized
            loading="eager"
            width={800}
            height={450}
            style={{ width: 152, height: 'auto' }}
          />
          <Image
            className="admin-base-brand__dark"
            src={BRAND_ASSETS.lockup.dark}
            alt="BlackStory"
            unoptimized
            loading="eager"
            width={800}
            height={450}
            style={{ width: 152, height: 'auto' }}
          />
        </>
      )}
    </Link>
  );

  // Story studio embeds its preview in an iframe without the admin shell chrome.
  if (embedded) return <>{children}</>;

  return (
    <div
      className={`admin-base-shell${login ? ' admin-base-shell--login' : ''}${
        collapsed && !login ? ' admin-base-shell--collapsed' : ''
      }`}
    >
      {!login && (
        <aside className="admin-base-sidebar" aria-label="Primary sidebar">
          <div className="admin-base-sidebar__head">
            {brand(collapsed, true)}
            <AdminButton
              variant="ghost"
              size="sm"
              iconOnly
              className="admin-base-sidebar__collapse"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-keyshortcuts="Meta+\\ Control+\\"
              title={collapsed ? 'Expand sidebar (⌘\\)' : 'Collapse sidebar (⌘\\)'}
              onClick={toggleCollapsed}
            >
              <FontAwesomeIcon icon={collapsed ? faAnglesRight : faAnglesLeft} aria-hidden="true" />
            </AdminButton>
          </div>
          {renderNav(collapsed)}
          {!collapsed ? (
            <div className="admin-base-sidebar__foot">
              <p>History, pinned to place.</p>
            </div>
          ) : null}
        </aside>
      )}
      <div className="admin-base-main">
        <header className="admin-base-topbar">
          {!login && (
            <div className="admin-base-mobile-menu">
              <AdminButton
                variant="ghost"
                size="sm"
                iconOnly
                aria-label="Open workspace navigation"
                onClick={() => setNavigationOpen(true)}
              >
                <FontAwesomeIcon icon={faBars} aria-hidden="true" />
              </AdminButton>
            </div>
          )}
          {login ? (
            <Link href="/stories" className="admin-base-login-return">
              <FontAwesomeIcon icon={faArrowLeft} aria-hidden="true" />
              <span>Return to BlackStory</span>
            </Link>
          ) : (
            <>
              <div className="admin-base-topbar__crumb">
                {location?.group ? (
                  <>
                    <span className="admin-base-topbar__group">{location.group}</span>
                    <span className="admin-base-topbar__sep" aria-hidden="true">
                      /
                    </span>
                  </>
                ) : null}
                <span className="admin-base-topbar__context">
                  {location?.label ?? 'Administration'}
                </span>
              </div>
              <button
                type="button"
                className="admin-base-search-trigger"
                onClick={openPalette}
                aria-keyshortcuts="Meta+K Control+K"
              >
                <FontAwesomeIcon icon={faMagnifyingGlass} aria-hidden="true" />
                <span>Search stories, entities, tags, authors…</span>
                <kbd>⌘K</kbd>
              </button>
            </>
          )}
          <div className="admin-base-topbar__account">
            {!login && (
              <AdminMenu
                trigger={
                  <>
                    <FontAwesomeIcon icon={faPlus} aria-hidden="true" />
                    <span>Create</span>
                  </>
                }
                triggerLabel="Create new content or record"
                triggerClassName="ds-adm-btn ds-adm-btn--primary ds-adm-btn--sm"
                groups={createMenuGroups}
              />
            )}
            <ThemeToggle />
            {ready && user && (
              <AdminMenu
                trigger={
                  <>
                    <FontAwesomeIcon icon={faCircleUser} aria-hidden="true" />
                    <span className="admin-base-session">{role ?? 'Staff'}</span>
                  </>
                }
                triggerLabel="Account and author profile"
                triggerClassName="ds-adm-btn ds-adm-btn--ghost ds-adm-btn--sm"
                groups={accountMenuGroups}
              />
            )}
            {!login && !user && (
              <AdminButton variant="ghost" size="sm" href="/stories">
                <FontAwesomeIcon icon={faArrowLeft} aria-hidden="true" />
                <span>Public site</span>
              </AdminButton>
            )}
          </div>
        </header>
        <div className="admin-base-content">{children}</div>
        <footer className="admin-base-footer">
          <span>
            <FontAwesomeIcon icon={faShieldHalved} aria-hidden="true" style={{ marginRight: 6 }} />
            BlackStory administration
          </span>
          <Link href="/methodology">Evidence and methodology</Link>
        </footer>
      </div>

      <AdminDrawer
        open={navigationOpen}
        onOpenChange={setNavigationOpen}
        side="left"
        title="Workspace navigation"
        hideTitle
        width="292px"
        className="admin-base-drawer"
      >
        <div style={{ marginBottom: 16 }}>{brand(false, true)}</div>
        {renderNav(false, () => setNavigationOpen(false))}
      </AdminDrawer>

      <CommandPalette
        open={paletteOpen}
        items={paletteItems}
        asyncItems={liveSearch.items}
        loading={liveSearch.loading}
        onQueryChange={setPaletteQuery}
        label="Workspace search and navigation"
        placeholder="Search stories, entities, authors, tags, sources, or jump to a desk…"
        onClose={() => {
          setPaletteOpen(false);
          setPaletteQuery('');
        }}
        onSelect={(item) => router.push(item.id)}
      />
    </div>
  );
}
