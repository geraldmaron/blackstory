'use client';

/**
 * Reusable expandable / fullscreen wrapper and hook for BlackStory 3D, Blender, and archival
 * figure exhibits.
 *
 * Uses a hybrid fullscreen strategy so desktop and iOS Safari behave identically:
 * - Immediate fixed full-viewport layer (`100vw x 100dvh`) with body scroll lock and Escape close
 * - Augmented with the native Fullscreen API (`requestFullscreen`) where supported, synced via
 *   `fullscreenchange`
 * - Respects `disabled` (used for P-04 `quiet` harm-adjacent figures: zero chrome, no enlargement)
 * - Restores focus with `preventScroll: true` so closing never jumps the reading position.
 */
import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCompress, faExpand } from '@fortawesome/free-solid-svg-icons';
import { cx } from '@repo/ui';
import './expandable-exhibit.css';

void React;

export type UseExhibitFullscreenResult = {
  readonly expanded: boolean;
  readonly enter: () => void;
  readonly exit: () => void;
  readonly toggle: () => void;
  readonly triggerRef: RefObject<HTMLButtonElement | null>;
};

export function useExhibitFullscreen(
  containerRef: RefObject<HTMLElement | null>,
  options?: { readonly nativeFullscreen?: boolean },
): UseExhibitFullscreenResult {
  const allowNative = options?.nativeFullscreen ?? true;
  const [expanded, setExpanded] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const prevOverflowRef = useRef<string | null>(null);
  const nativeActiveRef = useRef(false);

  const restoreFocus = useCallback(() => {
    const btn = triggerRef.current;
    if (!btn) return;
    requestAnimationFrame(() => {
      try {
        btn.focus({ preventScroll: true });
      } catch {
        // Older engines ignore focus options
      }
    });
  }, []);

  const exit = useCallback(() => {
    setExpanded((prev) => {
      if (!prev) return false;
      if (typeof document !== 'undefined' && document.fullscreenElement) {
        const el = containerRef.current;
        if (!el || document.fullscreenElement === el || el.contains(document.fullscreenElement)) {
          void document.exitFullscreen?.().catch(() => {});
        }
      }
      nativeActiveRef.current = false;
      restoreFocus();
      return false;
    });
  }, [containerRef, restoreFocus]);

  const enter = useCallback(() => {
    setExpanded(true);
    if (!allowNative || typeof document === 'undefined') return;
    // Defer one frame so portaled fullscreen containers have mounted in the DOM.
    requestAnimationFrame(() => {
      const el = containerRef.current;
      if (!el || typeof el.requestFullscreen !== 'function') return;
      if (document.fullscreenElement) return;
      try {
        const res = el.requestFullscreen();
        if (res && typeof res.then === 'function') {
          res
            .then(() => {
              nativeActiveRef.current = true;
            })
            .catch(() => {
              nativeActiveRef.current = false;
            });
        }
      } catch {
        nativeActiveRef.current = false;
      }
    });
  }, [allowNative, containerRef]);

  const toggle = useCallback(() => {
    if (expanded) exit();
    else enter();
  }, [expanded, enter, exit]);

  // Body scroll lock & root fullscreen stacking flag while expanded
  useEffect(() => {
    if (!expanded || typeof document === 'undefined') return undefined;
    prevOverflowRef.current = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.setAttribute('data-exhibit-fullscreen', 'true');
    return () => {
      document.body.style.overflow = prevOverflowRef.current ?? '';
      prevOverflowRef.current = null;
      document.documentElement.removeAttribute('data-exhibit-fullscreen');
    };
  }, [expanded]);

  // Escape key & native fullscreenchange synchronization
  useEffect(() => {
    if (!expanded || typeof document === 'undefined') return undefined;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        exit();
      }
    };

    const onFullscreenChange = () => {
      if (nativeActiveRef.current && !document.fullscreenElement) {
        nativeActiveRef.current = false;
        setExpanded(false);
        restoreFocus();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
    };
  }, [expanded, exit, restoreFocus]);

  return { expanded, enter, exit, toggle, triggerRef };
}

export type ExhibitFullscreenButtonProps = {
  readonly expanded: boolean;
  readonly onClick: () => void;
  readonly label?: string | undefined;
  readonly buttonRef?: RefObject<HTMLButtonElement | null> | undefined;
  readonly className?: string | undefined;
  readonly compact?: boolean | undefined;
};

export function ExhibitFullscreenButton({
  expanded,
  onClick,
  label,
  buttonRef,
  className,
  compact = false,
}: ExhibitFullscreenButtonProps) {
  const text = expanded ? 'Exit fullscreen' : compact ? 'Expand' : 'Fullscreen';
  const ariaLabel = label ?? (expanded ? 'Exit fullscreen view' : 'Expand exhibit fullscreen');
  return (
    <button
      ref={buttonRef}
      type="button"
      className={cx(
        'ds-expand-btn',
        expanded && 'ds-expand-btn--active',
        compact && 'ds-expand-btn--compact',
        className,
      )}
      aria-expanded={expanded}
      aria-label={ariaLabel}
      onClick={onClick}
    >
      <FontAwesomeIcon
        icon={expanded ? faCompress : faExpand}
        className="ds-expand-btn__ico"
        aria-hidden="true"
      />
      <span>{text}</span>
    </button>
  );
}

export type ExpandableExhibitProps = {
  readonly children?: ReactNode;
  /** Optional dedicated fullscreen view (e.g. full-resolution image with caption and receipt). */
  readonly expandedContent?: ReactNode;
  /** Short title printed in the fullscreen bar. */
  readonly title?: string | undefined;
  /** Accessible name for the expand button. */
  readonly label?: string | undefined;
  /** When true (e.g. P-04 quiet harm-adjacent material), renders children untouched with no button. */
  readonly disabled?: boolean | undefined;
  /** Placement of the inline button: top-right corner overlay or dedicated toolbar row above. */
  readonly variant?: 'overlay' | 'toolbar' | undefined;
  readonly className?: string | undefined;
};

export function ExpandableExhibit({
  children,
  expandedContent,
  title,
  label,
  disabled = false,
  variant = 'overlay',
  className,
}: ExpandableExhibitProps) {
  const inlineRef = useRef<HTMLDivElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const usePortal = Boolean(expandedContent);
  const { expanded, enter, exit, toggle, triggerRef } = useExhibitFullscreen(
    usePortal ? dialogRef : inlineRef,
  );

  if (disabled) {
    return <>{children}</>;
  }

  const buttonLabel = label ?? (title ? `Expand ${title} fullscreen` : 'Expand exhibit fullscreen');

  const inlineControl = (
    <ExhibitFullscreenButton
      buttonRef={triggerRef}
      expanded={expanded}
      onClick={usePortal ? enter : toggle}
      label={expanded ? `Exit fullscreen for ${title ?? 'exhibit'}` : buttonLabel}
      compact={variant === 'overlay'}
      className={variant === 'overlay' ? 'ds-expandable__overlay-btn' : undefined}
    />
  );

  const portalModal =
    usePortal && expanded && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={dialogRef}
            className="ds-expandable-modal"
            role="dialog"
            aria-modal="true"
            aria-label={title ? `${title} fullscreen view` : 'Fullscreen exhibit view'}
          >
            <div className="ds-expandable-modal__bar">
              <span className="ds-expandable-modal__title">{title ?? 'Exhibit view'}</span>
              <ExhibitFullscreenButton
                expanded
                onClick={exit}
                label={title ? `Exit fullscreen for ${title}` : 'Exit fullscreen view'}
              />
            </div>
            <div className="ds-expandable-modal__stage">{expandedContent}</div>
          </div>,
          document.body,
        )
      : null;

  return (
    <>
      <div
        ref={inlineRef}
        className={cx(
          'ds-expandable',
          `ds-expandable--${variant}`,
          !usePortal && expanded && 'ds-expandable--open',
          className,
        )}
      >
        {!usePortal && expanded ? (
          <div className="ds-expandable-modal__bar">
            <span className="ds-expandable-modal__title">{title ?? 'Exhibit view'}</span>
            <ExhibitFullscreenButton
              expanded
              onClick={exit}
              label={title ? `Exit fullscreen for ${title}` : 'Exit fullscreen view'}
            />
          </div>
        ) : variant === 'toolbar' ? (
          <div className="ds-expandable__toolbar">{inlineControl}</div>
        ) : (
          inlineControl
        )}
        <div className="ds-expandable__body">{children}</div>
      </div>
      {portalModal}
    </>
  );
}
