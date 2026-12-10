/**
 * Keeps one failed optional part (a chart, a figure) from taking the page down: on a render
 * error it shows a one-line Notice in place of its children and the rest of the page stays.
 * Catches client render errors only; a server-side throw still reaches the route's error.tsx.
 */
'use client';

import React, { Component, type ReactNode } from 'react';
import { Notice } from '@repo/ui';

void React;

export class SectionBoundary extends Component<
  { readonly label: string; readonly children: ReactNode },
  { readonly failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch(error: unknown) {
    console.error(error);
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <Notice tone="note" title={`${this.props.label} did not load`}>
        The rest of the page is unaffected.
      </Notice>
    );
  }
}
