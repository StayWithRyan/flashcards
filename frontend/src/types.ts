export interface Topic {
  id: string;
  name: string;
  parentId: string | null;
}

export type Rating = 'again' | 'hard' | 'good';

export interface Flashcard {
  id: string;
  topicId: string;
  question: string;
  answer: string; // shown during practice — kept short, typically bullet points, just enough to jog memory
  fullNote?: string; // optional full original note, revealed on demand if you need more than the hint
  sortOrder: number;
  createdAt: string; // ISO date
  lastPracticedAt: string | null; // ISO date
  nextReviewAt: string; // ISO date — due when <= now
  repetitionCount: number;
  easeFactor: number;
  intervalDays: number;
  lastRating: Rating | null;
}
