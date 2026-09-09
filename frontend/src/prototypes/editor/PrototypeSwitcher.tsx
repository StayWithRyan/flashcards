// PROTOTYPE. Floating variant switcher. Deliberately styled to look nothing like
// the app so it's never mistaken for part of the design being judged.

import { useEffect } from 'react';
import styles from './prototype.module.css';

export interface VariantSpec {
  key: string;
  name: string;
}

interface Props {
  variants: VariantSpec[];
  current: string;
  onChange: (key: string) => void;
  onExit: () => void;
}

/** Arrow keys are the switcher's shortcut, but this prototype is wall-to-wall
 * contenteditable — stealing them while the caret is in the document would make
 * the editors untestable. */
function isTyping(): boolean {
  const el = document.activeElement;
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || (el as HTMLElement).isContentEditable;
}

export default function PrototypeSwitcher({ variants, current, onChange, onExit }: Props) {
  const index = Math.max(0, variants.findIndex((v) => v.key === current));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping()) return;
      if (e.key === 'ArrowLeft') onChange(variants[(index - 1 + variants.length) % variants.length].key);
      if (e.key === 'ArrowRight') onChange(variants[(index + 1) % variants.length].key);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, variants, onChange]);

  return (
    <div className={styles.switcher}>
      <button
        type="button"
        className={styles.switcherArrow}
        onClick={() => onChange(variants[(index - 1 + variants.length) % variants.length].key)}
        aria-label="Previous variant"
      >
        ◀
      </button>
      <span className={styles.switcherLabel}>
        <span className={styles.switcherKey}>{variants[index].key}</span> — {variants[index].name}
      </span>
      <button
        type="button"
        className={styles.switcherArrow}
        onClick={() => onChange(variants[(index + 1) % variants.length].key)}
        aria-label="Next variant"
      >
        ▶
      </button>
      <button type="button" className={styles.switcherExit} onClick={onExit}>
        exit
      </button>
    </div>
  );
}
