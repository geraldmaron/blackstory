/**
 * The night surfaces (docs/ui/redesign-2026-12.md section 8): the front page and Nearby share one
 * living map, so it is mounted here, above both, and stays alive when a reader moves between
 * them. A surface joins the night world by moving into this group.
 */
import React from 'react';
import { NightStage } from '../../components/night/NightStage';
import './night.css';

void React;

export default function NightLayout({ children }: { readonly children: React.ReactNode }) {
  return <NightStage>{children}</NightStage>;
}
