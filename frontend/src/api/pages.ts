import type { Page } from '../types';
import { api } from './client';

export function getPages(): Promise<Page[]> {
  return api.get<Page[]>('/pages');
}

export function createPage(title: string, parentId: string | null): Promise<Page> {
  return api.post<Page>('/pages', { title, parentId });
}

export function renamePage(id: string, title: string): Promise<Page> {
  return api.patch<Page>(`/pages/${id}/title`, { title });
}

export function movePage(id: string, parentId: string | null): Promise<Page> {
  return api.patch<Page>(`/pages/${id}/move`, { parentId });
}

export function deletePage(id: string): Promise<void> {
  return api.delete<void>(`/pages/${id}`);
}
