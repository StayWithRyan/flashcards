import type { Topic } from '../types';
import { api } from './client';

export function getTopics(): Promise<Topic[]> {
  return api.get<Topic[]>('/topics');
}

export function createTopic(name: string, parentId: string | null): Promise<Topic> {
  return api.post<Topic>('/topics', { name, parentId });
}

export function renameTopic(id: string, name: string): Promise<Topic> {
  return api.put<Topic>(`/topics/${id}`, { name });
}

export function moveTopic(id: string, parentId: string | null): Promise<Topic> {
  return api.patch<Topic>(`/topics/${id}/move`, { parentId });
}

export function deleteTopic(id: string): Promise<void> {
  return api.delete<void>(`/topics/${id}`);
}
