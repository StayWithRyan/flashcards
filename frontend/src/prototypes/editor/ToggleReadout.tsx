// PROTOTYPE. Shared state surface: every variant renders this with whatever it
// extracted from its own document, so the four are directly comparable. This is
// exactly the shape Projection would write to the Flashcard table.

import type { ExtractedToggle } from './seed';
import styles from './prototype.module.css';

export default function ToggleReadout({ toggles }: { toggles: ExtractedToggle[] }) {
  return (
    <div className={styles.readout}>
      <div className={styles.readoutHead}>
        <span className={styles.readoutTitle}>Projection output — {toggles.length} flashcard{toggles.length === 1 ? '' : 's'}</span>
        <span className={styles.readoutHint}>ids must survive edits, and never collide after a paste</span>
      </div>

      {toggles.length === 0 ? (
        <p className={styles.readoutEmpty}>No toggles in the document yet — type “&gt; ” on an empty line.</p>
      ) : (
        toggles.map((t, i) => (
          <div className={styles.readoutRow} key={`${t.id}-${i}`}>
            <span className={styles.readoutId} title={t.id}>
              {t.id.slice(0, 8)}
            </span>
            <div>
              <div className={styles.readoutQ}>{t.question || <em>(empty question)</em>}</div>
              <div className={styles.readoutA}>{t.answer || <em>(empty answer)</em>}</div>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
