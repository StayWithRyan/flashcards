// PROTOTYPE. Mounts one editor variant inside the real Dashboard main panel, so the
// editors are judged against the real sidebar and page chrome rather than in a vacuum.
//
// Variants are lazy-loaded so only the selected one's bundle *and stylesheet* load —
// BlockNote ships global CSS that would otherwise bleed into the other three and make
// the comparison dishonest.

import { Suspense, lazy, useEffect } from 'react';
import PrototypeSwitcher from './PrototypeSwitcher';
import type { VariantSpec } from './PrototypeSwitcher';
import { SEED_TITLE } from './seed';
import styles from './prototype.module.css';

const VariantA = lazy(() => import('./VariantA_Tiptap'));
const VariantB = lazy(() => import('./VariantB_Lexical'));
const VariantC = lazy(() => import('./VariantC_BlockNote'));
const VariantD = lazy(() => import('./VariantD_Handrolled'));

export const PROTOTYPE_VARIANTS: VariantSpec[] = [
  { key: 'A', name: 'Tiptap / ProseMirror' },
  { key: 'B', name: 'Lexical' },
  { key: 'C', name: 'BlockNote' },
  { key: 'D', name: 'Hand-rolled contentEditable' },
];

/** The variant named by ?variant=, or null. Always null in production builds. */
export function getPrototypeVariant(): string | null {
  if (!import.meta.env.DEV) return null;
  const requested = new URLSearchParams(window.location.search).get('variant')?.toUpperCase();
  return requested && PROTOTYPE_VARIANTS.some((v) => v.key === requested) ? requested : null;
}

interface Props {
  /** Real page title from the selected topic, so density matches the actual app. */
  title: string;
  variant: string;
  onChange: (key: string) => void;
  onExit: () => void;
}

export default function EditorPrototypeHost({ title, variant, onChange, onExit }: Props) {
  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set('variant', variant);
    window.history.replaceState(null, '', url);
  }, [variant]);

  const exit = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete('variant');
    window.history.replaceState(null, '', url);
    onExit();
  };

  return (
    <div className={styles.frame}>
      <div className={styles.banner}>⚠ PROTOTYPE — editor bake-off. Nothing here is saved.</div>

      <h2 className={styles.title}>{title || SEED_TITLE}</h2>

      <Suspense fallback={<p className={styles.subtitle}>Loading editor…</p>}>
        {variant === 'A' && <VariantA key="A" />}
        {variant === 'B' && <VariantB key="B" />}
        {variant === 'C' && <VariantC key="C" />}
        {variant === 'D' && <VariantD key="D" />}
      </Suspense>

      <PrototypeSwitcher variants={PROTOTYPE_VARIANTS} current={variant} onChange={onChange} onExit={exit} />
    </div>
  );
}
