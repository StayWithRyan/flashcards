// Pure tree helpers operating on whatever topics/flashcards arrays are passed in —
// works the same whether that state came from mock data or a real API response.

import type { Topic, Flashcard } from '../types';

export function rootTopicsOf(topics: Topic[]): Topic[] {
  return childTopicsOf(topics, null);
}

export function childTopicsOf(topics: Topic[], parentId: string | null): Topic[] {
  return topics.filter((t) => t.parentId === parentId);
}

/** Includes the topic itself. */
export function descendantTopicIdsOf(topics: Topic[], topicId: string): string[] {
  const ids = [topicId];
  for (const child of childTopicsOf(topics, topicId)) {
    ids.push(...descendantTopicIdsOf(topics, child.id));
  }
  return ids;
}

export function cardsForSubtreeOf(topics: Topic[], flashcards: Flashcard[], topicId: string): Flashcard[] {
  const ids = new Set(descendantTopicIdsOf(topics, topicId));
  return flashcards.filter((f) => ids.has(f.topicId));
}
