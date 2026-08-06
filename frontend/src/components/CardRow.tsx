import { useState } from 'react';
import type { Flashcard } from '../types';
import { isDue } from '../dateUtils';
import styles from '../Dashboard.module.css';

interface CardRowProps {
  card: Flashcard;
  onOpen: (card: Flashcard) => void;
  /** Reorders `draggedId` to sit just before this row, within the same topic's list. */
  onDropCardBefore: (draggedId: string, targetId: string) => void;
}

export default function CardRow({ card, onOpen, onDropCardBefore }: CardRowProps) {
  const [dragOver, setDragOver] = useState(false);

  return (
    <div
      className={`${styles.cardRow} ${dragOver ? styles.cardRowDragOver : ''}`}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('application/x-card-id', card.id);
        e.dataTransfer.effectAllowed = 'move';
      }}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('application/x-card-id')) {
          e.preventDefault();
          setDragOver(true);
        }
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        const draggedId = e.dataTransfer.getData('application/x-card-id');
        if (draggedId && draggedId !== card.id) onDropCardBefore(draggedId, card.id);
      }}
      onClick={() => onOpen(card)}
    >
      <span className={styles.cardRowQuestion}>{card.question || 'Untitled'}</span>
      {isDue(card) && <span className={styles.cardRowDueBadge}>Due</span>}
    </div>
  );
}
