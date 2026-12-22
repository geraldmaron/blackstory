'use client';

import React, { type ReactNode } from 'react';
import {
  adminButtonClassName,
  type AdminButtonSize,
  type AdminButtonVariant,
} from './admin-button-classes.js';

void React;

export { adminButtonClassName, type AdminButtonSize, type AdminButtonVariant };

export type AdminButtonProps = {
  readonly variant?: AdminButtonVariant;
  readonly size?: AdminButtonSize;
  readonly iconOnly?: boolean;
  readonly href?: string;
  readonly target?: string;
  readonly rel?: string;
  readonly type?: 'button' | 'submit' | 'reset';
  readonly disabled?: boolean;
  readonly loading?: boolean;
  readonly onClick?: () => void;
  readonly children: ReactNode;
  readonly className?: string;
  readonly 'aria-label'?: string;
  readonly 'aria-expanded'?: boolean;
  readonly 'aria-pressed'?: boolean;
  readonly 'aria-keyshortcuts'?: string;
  readonly title?: string;
};

export function AdminButton({
  variant = 'secondary',
  size = 'md',
  iconOnly = false,
  href,
  target,
  rel,
  type = 'button',
  disabled = false,
  loading = false,
  onClick,
  children,
  className,
  ...aria
}: AdminButtonProps) {
  const classes = adminButtonClassName(variant, size, iconOnly, className);
  if (href) {
    return (
      <a className={classes} href={href} target={target} rel={rel} {...aria}>
        {children}
      </a>
    );
  }
  return (
    <button
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      onClick={onClick}
      {...aria}
    >
      {children}
    </button>
  );
}
