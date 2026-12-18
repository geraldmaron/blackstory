'use client';

import React, { type ReactNode } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import { cx } from '../utils/cx.js';

void React;

export type AdminDialogProps = {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly title: string;
  readonly description?: string;
  readonly width?: string;
  readonly children: ReactNode;
  readonly footer?: ReactNode;
  readonly className?: string;
};

export function AdminDialog({
  open,
  onOpenChange,
  title,
  description,
  width = '640px',
  children,
  footer,
  className,
}: AdminDialogProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="ds-adm-dialog-backdrop" />
        <Dialog.Popup
          className={cx('ds-adm-dialog-popup', className)}
          style={{ width: `min(${width}, calc(100vw - 32px))` }}
        >
          <div className="ds-adm-dialog-head">
            <div>
              <Dialog.Title className="ds-adm-dialog-title">{title}</Dialog.Title>
              {description ? (
                <Dialog.Description className="ds-adm-dialog-desc">
                  {description}
                </Dialog.Description>
              ) : null}
            </div>
            <Dialog.Close
              className="ds-adm-btn ds-adm-btn--ghost ds-adm-btn--sm ds-adm-btn--icon"
              aria-label={`Close ${title}`}
            >
              ×
            </Dialog.Close>
          </div>
          <div className="ds-adm-dialog-body">{children}</div>
          {footer ? <div className="ds-adm-dialog-foot">{footer}</div> : null}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
