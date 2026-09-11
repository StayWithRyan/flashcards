import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import type { DocumentNode, PracticeCard, Rating } from '../types';
import * as practiceApi from '../api/practice';
import styles from '../Dashboard.module.css';

const RATINGS: { rating: Rating; icon: string; className: string }[] = [
  { rating: 'Again', icon: '🔁', className: styles.ratingAgain },
  { rating: 'Hard', icon: '🤔', className: styles.ratingHard },
  { rating: 'Good', icon: '✅', className: styles.ratingGood },
];

const CARD_EXIT_MS = 240;

const EXIT_CLASSES: Record<Rating, string> = {
  Again: styles.flipCardExitAgain,
  Hard: styles.flipCardExitHard,
  Good: styles.flipCardExitGood,
};

/**
 * A session, from either entry point: everything due across the workspace, or every card in one
 * page's subtree. Which one it is comes from the route.
 */
export default function Practice() {
  const { pageId } = useParams();
  const navigate = useNavigate();

  const [cards, setCards] = useState<PracticeCard[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [exiting, setExiting] = useState<Rating | null>(null);
  const [tally, setTally] = useState<Record<Rating, number>>({ Again: 0, Hard: 0, Good: 0 });
  const [rateFailed, setRateFailed] = useState(false);

  // Fetched once, and never again for the life of the session: a rating advances the card's
  // schedule, so re-reading the queue would reshuffle it under the person working through it.
  useEffect(() => {
    (pageId ? practiceApi.getPageSession(pageId) : practiceApi.getDueSession())
      .then(setCards)
      .catch((err) => setLoadError(err instanceof Error ? err.message : 'Failed to load'));
  }, [pageId]);

  const exitPath = pageId ? `/page/${pageId}` : '/';
  const exit = () => navigate(exitPath);

  if (loadError) {
    return (
      <Screen>
        <div className={styles.emptyState}>
          <p>Couldn't start this session: {loadError}</p>
          <Link className={styles.backLink} to={exitPath}>
            Back to your pages
          </Link>
        </div>
      </Screen>
    );
  }

  if (!cards) {
    return (
      <Screen>
        <p className={styles.emptyNote}>Loading…</p>
      </Screen>
    );
  }

  if (cards.length === 0) {
    return (
      <Screen>
        <div className={styles.emptyState}>
          <div className={styles.emptyStateEmoji}>🌱</div>
          <p>{pageId ? 'This page has no cards yet — write a toggle to make one.' : 'Nothing is due right now. Enjoy the day off!'}</p>
          <Link className={styles.backLink} to={exitPath}>
            Back to your pages
          </Link>
        </div>
      </Screen>
    );
  }

  const total = cards.length;
  const current = index < total ? cards[index] : null;

  function rate(rating: Rating) {
    if (!current || exiting) return;

    practiceApi
      .rateCard(current.blockId, rating)
      .then(() => setRateFailed(false))
      .catch(() => setRateFailed(true));

    setTally((prev) => ({ ...prev, [rating]: prev[rating] + 1 }));
    setExiting(rating);
    window.setTimeout(() => {
      setExiting(null);
      setRevealed(false);
      setIndex((i) => i + 1);
    }, CARD_EXIT_MS);
  }

  if (!current) {
    const reviewed = tally.Again + tally.Hard + tally.Good;
    const accuracy = reviewed > 0 ? Math.round((tally.Good / reviewed) * 100) : 0;

    return (
      <Screen>
        <div className={styles.summaryWrap}>
          <div className={styles.summaryEmoji}>🎉</div>
          <h2 className={styles.summaryTitle}>Session complete!</h2>
          <p className={styles.summarySub}>
            {reviewed} card{reviewed === 1 ? '' : 's'} reviewed
          </p>
          <div className={styles.summaryStats}>
            <Stat value={tally.Good} label="Good" />
            <Stat value={tally.Hard} label="Hard" />
            <Stat value={tally.Again} label="Again" />
            <Stat value={`${accuracy}%`} label="Accuracy" />
          </div>
          <button className={styles.pillBtn} onClick={exit}>
            Back to your pages
          </button>
        </div>
      </Screen>
    );
  }

  return (
    <Screen>
      <div className={styles.practiceHeader}>
        <button className={styles.exitLink} onClick={exit}>
          ✕ Exit
        </button>
        <div className={styles.progressBarTrack}>
          <div className={styles.progressBarFill} style={{ width: `${(index / total) * 100}%` }} />
        </div>
        <span className={styles.progressText}>
          Card {index + 1} of {total}
        </span>
      </div>

      {rateFailed && <p className={styles.saveWarning}>Couldn't record your last rating — that card keeps its old schedule.</p>}

      <div className={styles.stackWrap}>
        {total - index > 2 && <div className={`${styles.stackBehind} ${styles.stackBehind2}`} />}
        {total - index > 1 && <div className={`${styles.stackBehind} ${styles.stackBehind1}`} />}
        <div
          className={[styles.flipCard, revealed ? styles.flipCardFlipped : '', exiting ? EXIT_CLASSES[exiting] : ''].join(' ')}
          onClick={() => setRevealed((r) => !r)}
        >
          <div className={styles.flipCardFace}>
            <span className={styles.flipCardLabel}>Question</span>
            <p className={styles.flipCardText}>{current.question}</p>
            {!revealed && <span className={styles.flipHint}>Tap to reveal answer</span>}
          </div>
          <div className={`${styles.flipCardFace} ${styles.flipCardBack}`}>
            <span className={styles.flipCardLabel}>Answer</span>
            <div className={styles.flipCardText}>
              <AnswerNodes nodes={current.answer.content} />
            </div>
          </div>
        </div>
      </div>

      <div className={styles.ratingRow}>
        {RATINGS.map(({ rating, icon, className }) => (
          <button
            key={rating}
            className={`${styles.ratingBtn} ${className}`}
            disabled={!revealed}
            onClick={() => rate(rating)}
          >
            <span className={styles.ratingIcon}>{icon}</span>
            {rating}
          </button>
        ))}
      </div>
    </Screen>
  );
}

function Screen({ children }: { children: React.ReactNode }) {
  return (
    <div className={styles.root}>
      <div className={styles.container}>{children}</div>
    </div>
  );
}

function Stat({ value, label }: { value: number | string; label: string }) {
  return (
    <div className={styles.statItem}>
      <span className={styles.statNum}>{value}</span>
      <span className={styles.statLabel}>{label}</span>
    </div>
  );
}

// ---------------- Answer rendering ----------------

function AnswerNodes({ nodes }: { nodes?: DocumentNode[] }) {
  return <>{(nodes ?? []).map((node, i) => <AnswerNode key={i} node={node} />)}</>;
}

function AnswerNode({ node }: { node: DocumentNode }) {
  switch (node.type) {
    case 'text':
      return <>{node.text}</>;
    case 'paragraph':
      return (
        <p>
          <AnswerNodes nodes={node.content} />
        </p>
      );
    case 'bulletList':
      return (
        <ul>
          <AnswerNodes nodes={node.content} />
        </ul>
      );
    case 'listItem':
      return (
        <li>
          <AnswerNodes nodes={node.content} />
        </li>
      );
    // A nested toggle is a card in its own right. It shows its question and nothing else, so
    // answering this one doesn't give away the one that comes round later.
    case 'toggle':
      return (
        <div className={styles.answerToggle}>
          <span className={styles.answerToggleChevron}>▶</span>
          <AnswerNodes nodes={node.content?.find((child) => child.type === 'toggleSummary')?.content} />
        </div>
      );
    default:
      return <AnswerNodes nodes={node.content} />;
  }
}
