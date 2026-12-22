'use client';

import React, { type ReactNode } from 'react';
import { Menu } from '@base-ui/react/menu';
import { cx } from '../utils/cx.js';

void React;

export type AdminMenuItem = {
  readonly id: string;
  readonly label: string;
  readonly description?: string;
  readonly shortcut?: string;
  readonly icon?: ReactNode;
  readonly disabled?: boolean;
  readonly danger?: boolean;
  readonly onSelect: () => void;
};

export type AdminMenuGroup = {
  readonly id: string;
  readonly label?: string;
  readonly items: readonly AdminMenuItem[];
};

export type AdminMenuProps = {
  readonly trigger: ReactNode;
  readonly triggerLabel?: string;
  readonly triggerClassName?: string;
  readonly align?: 'start' | 'center' | 'end';
  readonly sideOffset?: number;
  readonly groups: readonly AdminMenuGroup[];
};

export function AdminMenu({
  trigger,
  triggerLabel,
  triggerClassName,
  align = 'end',
  sideOffset = 6,
  groups,
}: AdminMenuProps) {
  return (
    <Menu.Root>
      <Menu.Trigger
        className={cx('ds-adm-menu-trigger', triggerClassName)}
        aria-label={triggerLabel}
      >
        {trigger}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align={align} sideOffset={sideOffset} className="ds-adm-menu-positioner">
          <Menu.Popup className="ds-adm-menu-popup">
            {groups.map((group, groupIndex) => (
              <Menu.Group key={group.id} className="ds-adm-menu-group">
                {groupIndex > 0 ? <Menu.Separator className="ds-adm-menu-separator" /> : null}
                {group.label ? (
                  <Menu.GroupLabel className="ds-adm-menu-group-label">
                    {group.label}
                  </Menu.GroupLabel>
                ) : null}
                {group.items.map((item) => (
                  <Menu.Item
                    key={item.id}
                    disabled={item.disabled}
                    className={cx('ds-adm-menu-item', item.danger && 'ds-adm-menu-item--danger')}
                    onClick={item.onSelect}
                  >
                    {item.icon ? <span className="ds-adm-menu-item__icon">{item.icon}</span> : null}
                    <span className="ds-adm-menu-item__body">
                      <span className="ds-adm-menu-item__label">{item.label}</span>
                      {item.description ? (
                        <span className="ds-adm-menu-item__desc">{item.description}</span>
                      ) : null}
                    </span>
                    {item.shortcut ? (
                      <kbd className="ds-adm-menu-item__shortcut">{item.shortcut}</kbd>
                    ) : null}
                  </Menu.Item>
                ))}
              </Menu.Group>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
