import type { Flashcard, Rating } from '../types';
import { api } from './client';

export function getFlashcards(): Promise<Flashcard[]> {
  return api.get<Flashcard[]>('/flashcards');
}

export function createFlashcard(topicId: string, question: string, answer: string, fullNote: string): Promise<Flashcard> {
  return api.post<Flashcard>('/flashcards', { topicId, question, answer, fullNote: fullNote || null });
}

export function updateFlashcard(id: string, question: string, answer: string, fullNote: string): Promise<Flashcard> {
  return api.put<Flashcard>(`/flashcards/${id}`, { question, answer, fullNote: fullNote || null });
}

export function deleteFlashcard(id: string): Promise<void> {
  return api.delete<void>(`/flashcards/${id}`);
}

export function moveFlashcard(id: string, topicId: string): Promise<Flashcard> {
  return api.patch<Flashcard>(`/flashcards/${id}/move`, { topicId });
}

/** Moves the card to sit just before `beforeId` within its topic's list, or to the end if null. */
export function reorderFlashcard(id: string, beforeId: string | null): Promise<void> {
  return api.patch<void>(`/flashcards/${id}/reorder`, { beforeId });
}

export function practiceFlashcard(id: string, rating: Rating): Promise<Flashcard> {
  return api.post<Flashcard>(`/flashcards/${id}/practice`, { rating });
}
