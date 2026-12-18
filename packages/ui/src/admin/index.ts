/**
 * Headless, flat-matte administration primitives built on `@base-ui/react` and `@tanstack/react-table`.
 * Styled strictly with BlackStory `--ds-*` tokens via `@repo/ui/admin.css`.
 */

export { AdminButton, type AdminButtonProps } from './AdminButton.js';
export {
  adminButtonClassName,
  type AdminButtonSize,
  type AdminButtonVariant,
} from './admin-button-classes.js';
export { AdminBadge, type AdminBadgeProps, type AdminBadgeTone } from './AdminBadge.js';
export {
  AdminMenu,
  type AdminMenuGroup,
  type AdminMenuItem,
  type AdminMenuProps,
} from './AdminMenu.js';
export { AdminDrawer, type AdminDrawerProps } from './AdminDrawer.js';
export { AdminDialog, type AdminDialogProps } from './AdminDialog.js';
export {
  AdminDataTable,
  type AdminDataTableProps,
  type AdminTableColumnDef,
  type AdminTableFeatures,
} from './AdminDataTable.js';
