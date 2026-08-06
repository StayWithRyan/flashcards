import { useMemo, useState } from 'react';
import type { Flashcard, Rating } from '../types';
import { renderBulletText } from './richText';
import styles from '../Dashboard.module.css';

interface PracticeProps {
  cardIds: string[];
  flashcards: Flashcard[];
  onRate: (cardId: string, rating: Rating) => void;
  onExit: () => void;
}

interface Tally {
  again: number;
  hard: number;
  good: number;
}

export default function Practice({ cardIds, flashcards, onRate, onExit }: PracticeProps) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [showFullNote, setShowFullNote] = useState(false);
  const [exiting, setExiting] = useState<Rating | null>(null);
  const [tally, setTally] = useState<Tally>({ again: 0, hard: 0, good: 0 });

  const orderedCards = useMemo(
    () => cardIds.map((id) => flashcards.find((f) => f.id === id)).filter((f): f is Flashcard => Boolean(f)),
    // cardIds is fixed for the session; flashcards is intentionally excluded so the
    // order/list doesn't reshuffle mid-session as ratings mutate the underlying data.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cardIds]
  );

  const done = index >= orderedCards.length;
  const current = done ? null : orderedCards[index];
  const total = orderedCards.length;

  function rate(rating: Rating) {
    if (!current || exiting) return;
    onRate(current.id, rating);
    setTally((prev) => ({ ...prev, [rating]: prev[rating] + 1 }));
    setExiting(rating);
    window.setTimeout(() => {
      setExiting(null);
      setFlipped(false);
      setShowFullNote(false);
      setIndex((i) => i + 1);
    }, 240);
  }

  if (done) {
    const reviewed = tally.again + tally.hard + tally.good;
    const accuracy = reviewed > 0 ? Math.round((tally.good / reviewed) * 100) : 0;
    return (
      <div>
        <div className={styles.summaryWrap}>
          <div className={styles.summaryEmoji}>🎉</div>
          <h2 className={styles.summaryTitle}>Session complete!</h2>
          <p className={styles.summarySub}>
            {reviewed} card{reviewed === 1 ? '' : 's'} reviewed
          </p>
          <div className={styles.summaryStats}>
            <div className={styles.statItem}>
              <span className={styles.statNum}>{tally.good}</span>
              <span className={styles.statLabel}>Good</span>
            </div>
            <div className={styles.statItem}>
              <span className={styles.statNum}>{tally.hard}</span>
              <span className={styles.statLabel}>Hard</span>
            </div>
            <div className={styles.statItem}>
              <span className={styles.statNum}>{tally.again}</span>
              <span className={styles.statLabel}>Again</span>
            </div>
            <div className={styles.statItem}>
              <span className={styles.statNum}>{accuracy}%</span>
              <span className={styles.statLabel}>Accuracy</span>
            </div>
          </div>
          <button className={styles.pillBtn} onClick={onExit}>
            Back to dashboard
          </button>
        </div>
      </div>
    );
  }

  const exitClass =
    exiting === 'good'
      ? styles.flipCardExitGood
      : exiting === 'again'
      ? styles.flipCardExitAgain
      : exiting === 'hard'
      ? styles.flipCardExitHard
      : '';

  return (
    <div>
      <div className={styles.practiceHeader}>
        <button className={styles.exitLink} onClick={onExit}>
          ✕ Exit
        </button>
        <div className={styles.progressBarTrack}>
          <div className={styles.progressBarFill} style={{ width: `${(index / total) * 100}%` }} />
        </div>
        <span className={styles.progressText}>
          Card {index + 1} of {total}
        </span>
      </div>

      <div className={styles.stackWrap}>
        {total - index > 2 && <div className={`${styles.stackBehind} ${styles.stackBehind2}`} />}
        {total - index > 1 && <div className={`${styles.stackBehind} ${styles.stackBehind1}`} />}
        {current && (
          <div
            className={`${styles.flipCard} ${flipped ? styles.flipCardFlipped : ''} ${exitClass}`}
            onClick={() => setFlipped((f) => !f)}
          >
            <div className={styles.flipCardFace}>
              <span className={styles.flipCardLabel}>Question</span>
              <p className={styles.flipCardText}>{current.question}</p>
              {!flipped && <span className={styles.flipHint}>Tap to reveal answer</span>}
            </div>
            <div className={`${styles.flipCardFace} ${styles.flipCardBack}`}>
              <span className={styles.flipCardLabel}>Answer</span>
              <div className={styles.flipCardText}>{renderBulletText(current.answer)}</div>
              {current.fullNote && (
                <button
                  type="button"
                  className={styles.fullNoteToggle}
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowFullNote((v) => !v);
                  }}
                >
                  {showFullNote ? 'Hide full note' : 'Show full note'}
                </button>
              )}
              {showFullNote && current.fullNote && (
                <div className={styles.fullNotePanel}>{renderBulletText(current.fullNote)}</div>
              )}
            </div>
          </div>
        )}
      </div>

      <div className={styles.ratingRow}>
        <button
          className={`${styles.ratingBtn} ${styles.ratingAgain}`}
          disabled={!flipped}
          onClick={() => rate('again')}
        >
          <span className={styles.ratingIcon}>🔁</span>
          Again
        </button>
        <button
          className={`${styles.ratingBtn} ${styles.ratingHard}`}
          disabled={!flipped}
          onClick={() => rate('hard')}
        >
          <span className={styles.ratingIcon}>🤔</span>
          Hard
        </button>
        <button
          className={`${styles.ratingBtn} ${styles.ratingGood}`}
          disabled={!flipped}
          onClick={() => rate('good')}
        >
          <span className={styles.ratingIcon}>✅</span>
          Good
        </button>
      </div>
    </div>
  );
}
