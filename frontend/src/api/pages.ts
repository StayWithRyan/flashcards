import type { DocumentNode, Page } from '../types';
import { api } from './client';

/** A page as a mutation hands it back: its own fields only, without the tree's counts. */
type SavedPage = Omit<Page, 'cardCount' | 'dueCount'>;

export function getPages(): Promise<Page[]> {
  return api.get<Page[]>('/pages');
}

export function createPage(title: string, parentId: string | null): Promise<SavedPage> {
  return api.post<SavedPage>('/pages', { title, parentId });
}

export function renamePage(id: string, title: string): Promise<SavedPage> {
  return api.patch<SavedPage>(`/pages/${id}/title`, { title });
}

export function movePage(id: string, parentId: string | null): Promise<SavedPage> {
  return api.patch<SavedPage>(`/pages/${id}/move`, { parentId });
}

export function deletePage(id: string): Promise<void> {
  return api.delete<void>(`/pages/${id}`);
}

export function getDocument(id: string): Promise<DocumentNode> {
  return api.get<{ document: DocumentNode }>(`/pages/${id}`).then((r) => r.document);
}

/** `keepalive` lets a final flush outlive the page that started it — a tab close, or a route change. */
export function saveDocument(id: string, document: DocumentNode, keepalive = false): Promise<void> {
  return api.put<void>(`/pages/${id}/content`, { document }, { keepalive });
}
