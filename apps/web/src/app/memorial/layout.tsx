/**
 * Memorial route layout loads the curated 3-face calm handwriting stack synchronized
 * identically with native mobile (Caveat, Patrick Hand, Shadows Into Light).
 */
import type { ReactNode } from 'react';
import { Caveat, Patrick_Hand, Shadows_Into_Light } from 'next/font/google';

const handCaveat = Caveat({
  subsets: ['latin'],
  variable: '--ds-font-hand-caveat',
  display: 'swap',
});

const handPatrick = Patrick_Hand({
  weight: '400',
  subsets: ['latin'],
  variable: '--ds-font-hand-patrick',
  display: 'swap',
});

const handShadows = Shadows_Into_Light({
  weight: '400',
  subsets: ['latin'],
  variable: '--ds-font-hand-shadows',
  display: 'swap',
});

const handFontClassName = [handCaveat.variable, handPatrick.variable, handShadows.variable].join(
  ' ',
);

export default function MemorialLayout({ children }: { readonly children: ReactNode }) {
  return <div className={handFontClassName}>{children}</div>;
}
