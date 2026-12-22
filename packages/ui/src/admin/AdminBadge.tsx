'use client';

import React, { type ReactNode } from 'react';
import { cx } from '../utils/cx.js';

void React;

export type AdminBadgeTone = 'default' | 'accent' | 'success' | 'warning' | 'danger' | 'muted';

export type AdminBadgeProps = {
  readonly tone?: AdminBadgeTone;
  readonly children: ReactNode;
  readonly className?: string;
  readonly title?: string;
  readonly 'aria-label'?: string;
};

export function AdminBadge({
  tone = 'default',
  children,
  className,
  title,
  'aria-label': ariaLabel,
}: AdminBadgeProps) {
  return (
    <span
      className={cx('ds-adm-badge', `ds-adm-badge--${tone}`, className)}
      title={title}
      aria-label={ariaLabel}
    >
      {children}
    </span>
  );
}
