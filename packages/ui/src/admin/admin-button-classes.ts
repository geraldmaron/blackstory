import { cx } from '../utils/cx.js';

export type AdminButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type AdminButtonSize = 'sm' | 'md';

export function adminButtonClassName(
  variant: AdminButtonVariant = 'secondary',
  size: AdminButtonSize = 'md',
  iconOnly = false,
  className?: string,
): string {
  return cx(
    'ds-adm-btn',
    `ds-adm-btn--${variant}`,
    `ds-adm-btn--${size}`,
    iconOnly && 'ds-adm-btn--icon',
    className,
  );
}
