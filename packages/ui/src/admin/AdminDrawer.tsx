'use client';

import React, { type ReactNode } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import { cx } from '../utils/cx.js';

void React;

export type AdminDrawerProps = {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly side?: 'left' | 'right';
  readonly title: string;
  readonly hideTitle?: boolean;
  readonly width?: string;
  readonly children: ReactNode;
  readonly className?: string;
};

export function AdminDrawer({
  open,
  onOpenChange,
  side = 'left',
  title,
  hideTitle = false,
  width = '300px',
  children,
  className,
}: AdminDrawerProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="ds-adm-drawer-backdrop" />
        <Dialog.Popup
          className={cx('ds-adm-drawer-popup', `ds-adm-drawer-popup--${side}`, className)}
          style={{ width: `min(${width}, 92vw)` }}
        >
          <div className="ds-adm-drawer-head">
            <Dialog.Title className={hideTitle ? 'ds-visually-hidden' : 'ds-adm-drawer-title'}>
              {title}
            </Dialog.Title>
            <Dialog.Close
              className="ds-adm-btn ds-adm-btn--ghost ds-adm-btn--sm ds-adm-btn--icon"
              aria-label={`Close ${title}`}
            >
              ×
            </Dialog.Close>
          </div>
          <div className="ds-adm-drawer-body">{children}</div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
