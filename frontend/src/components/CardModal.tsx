import { useState } from 'react';
import type { Flashcard } from '../types';
import styles from '../Dashboard.module.css';

interface CardModalProps {
  /** Present when editing an existing card; absent when creating a new one. */
  card?: Flashcard;
  onClose: () => void;
  onSave: (question: string, answer: string, fullNote: string) => void;
  onDelete?: () => void;
}

export default function CardModal({ card, onClose, onSave, onDelete }: CardModalProps) {
  const [question, setQuestion] = useState(card?.question ?? '');
  const [answer, setAnswer] = useState(card?.answer ?? '');
  const [fullNote, setFullNote] = useState(card?.fullNote ?? '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(question, answer, fullNote);
  };

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <h3 className={styles.modalTitle}>{card ? 'Edit flashcard 🎴' : 'New flashcard 🎴'}</h3>
        <form onSubmit={handleSubmit}>
          <div className={styles.field}>
            <label htmlFor="card-q">Question</label>
            <textarea id="card-q" rows={2} value={question} onChange={(e) => setQuestion(e.target.value)} autoFocus required />
          </div>
          <div className={styles.field}>
            <label htmlFor="card-a">Answer</label>
            <textarea id="card-a" rows={3} value={answer} onChange={(e) => setAnswer(e.target.value)} required />
          </div>
          <div className={styles.field}>
            <label htmlFor="card-note">Full note (optional)</label>
            <textarea id="card-note" rows={5} value={fullNote} onChange={(e) => setFullNote(e.target.value)} />
          </div>
          <div className={styles.modalActions}>
            {card && onDelete && (
              <button type="button" className={styles.pillBtnDanger} onClick={onDelete} style={{ marginRight: 'auto' }}>
                🗑 Delete
              </button>
            )}
            <button type="button" className={styles.pillBtnGhost} onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className={styles.pillBtn}>
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
