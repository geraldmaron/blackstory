'use client';
import React, { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';

void React;

/** Accessible WAI-ARIA tabs keeping inactive panels mounted so unsaved form state stays intact. */
export function ManagementTabs({
  panels,
}: {
  panels: { id: string; label: string; content: ReactNode }[];
}) {
  const baseId = useId();
  const [active, setActive] = useState<string>(panels[0]?.id ?? '');
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const activeId = panels.some((panel) => panel.id === active) ? active : (panels[0]?.id ?? '');

  function selectIndex(nextIndex: number) {
    const nextPanel = panels[nextIndex];
    if (!nextPanel) return;
    setActive(nextPanel.id);
    tabRefs.current[nextIndex]?.focus();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (panels.length === 0) return;
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      selectIndex((index + 1) % panels.length);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      selectIndex((index - 1 + panels.length) % panels.length);
    } else if (event.key === 'Home') {
      event.preventDefault();
      selectIndex(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      selectIndex(panels.length - 1);
    }
  }

  return (
    <div className="ds-adm-tabs">
      <div className="ds-adm-tabs__bar" role="tablist">
        {panels.map((panel, index) => {
          const isActive = panel.id === activeId;
          return (
            <button
              key={panel.id}
              ref={(node) => {
                tabRefs.current[index] = node;
              }}
              type="button"
              role="tab"
              id={`${baseId}-tab-${panel.id}`}
              aria-selected={isActive}
              aria-controls={`${baseId}-panel-${panel.id}`}
              tabIndex={isActive ? 0 : -1}
              className="ds-adm-tabs__tab"
              onClick={() => setActive(panel.id)}
              onKeyDown={(event) => handleKeyDown(event, index)}
            >
              {panel.label}
            </button>
          );
        })}
      </div>
      {panels.map((panel) => {
        const isActive = panel.id === activeId;
        return (
          <div
            key={panel.id}
            role="tabpanel"
            id={`${baseId}-panel-${panel.id}`}
            aria-labelledby={`${baseId}-tab-${panel.id}`}
            hidden={!isActive}
            className="ds-adm-tabs__panel"
          >
            {panel.content}
          </div>
        );
      })}
    </div>
  );
}
