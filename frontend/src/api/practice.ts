import type { PracticeCard, Rating } from '../types';
import { api } from './client';

/** Everything due across the workspace, soonest review first. */
export function getDueSession(): Promise<PracticeCard[]> {
  return api.get<PracticeCard[]>('/practice/due');
}

/** Every card in a page's subtree, due or not, in document order. */
export function getPageSession(pageId: string): Promise<PracticeCard[]> {
  return api.get<PracticeCard[]>(`/practice/page/${pageId}`);
}

export function rateCard(blockId: string, rating: Rating): Promise<void> {
  return api.post<void>(`/practice/${blockId}`, { rating });
}
