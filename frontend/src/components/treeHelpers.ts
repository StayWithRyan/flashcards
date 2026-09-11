// Pure tree helpers operating on whatever pages array is passed in —
// works the same whether that state came from mock data or a real API response.

import type { Page } from '../types';

export function rootPagesOf(pages: Page[]): Page[] {
  return childPagesOf(pages, null);
}

export function childPagesOf(pages: Page[], parentId: string | null): Page[] {
  return pages.filter((p) => p.parentId === parentId);
}

/** Nearest parent first. Excludes the page itself. */
export function ancestorPageIdsOf(pages: Page[], pageId: string): string[] {
  const byId = new Map(pages.map((p) => [p.id, p]));
  const ids: string[] = [];
  let cur = byId.get(pageId)?.parentId ?? null;
  while (cur) {
    ids.push(cur);
    cur = byId.get(cur)?.parentId ?? null;
  }
  return ids;
}

/** Includes the page itself. */
export function descendantPageIdsOf(pages: Page[], pageId: string): string[] {
  const ids = [pageId];
  for (const child of childPagesOf(pages, pageId)) {
    ids.push(...descendantPageIdsOf(pages, child.id));
  }
  return ids;
}
