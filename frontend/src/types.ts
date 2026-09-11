export interface Page {
  id: string;
  title: string;
  parentId: string | null;
  /** Toggles on this page that have become flashcards, and how many of those are due. */
  cardCount: number;
  dueCount: number;
}

export type Rating = 'Again' | 'Hard' | 'Good';

/** A toggle as practice sees it: its summary line, and its descendants as a document to render. */
export interface PracticeCard {
  blockId: string;
  question: string;
  answer: DocumentNode;
}

/**
 * One node of the editor's JSON for a page — the doc itself is the root node. Assembled from
 * blocks when a page is opened, taken apart into blocks when it is saved; never stored as-is.
 * A node is a block when it carries a blockId attr, and inline text when it doesn't.
 */
export type DocumentNode = {
  type: string;
  attrs?: Record<string, unknown>;
  content?: DocumentNode[];
  text?: string;
  marks?: { type: string; attrs?: Record<string, unknown> }[];
};
