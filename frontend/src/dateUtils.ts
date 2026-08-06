import type { Flashcard } from './types';

export function isDue(f: Flashcard, at: Date = new Date()): boolean {
  return new Date(f.nextReviewAt).getTime() <= at.getTime();
}
