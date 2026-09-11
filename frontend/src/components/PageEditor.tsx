import { useCallback, useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import { Document } from '@tiptap/extension-document';
import { Paragraph } from '@tiptap/extension-paragraph';
import { Text } from '@tiptap/extension-text';
import { BulletList, ListItem } from '@tiptap/extension-list';
import { UndoRedo } from '@tiptap/extensions';
import type { DocumentNode } from '../types';
import * as pagesApi from '../api/pages';
import { BlockId } from './blockId';
import { Toggle, ToggleBody, ToggleSummary } from './toggle';
import styles from '../Dashboard.module.css';

const AUTOSAVE_DEBOUNCE_MS = 800;
const AUTOSAVE_CEILING_MS = 5000;

function emptyDocument(): DocumentNode {
  // A page with no blocks still needs one paragraph to type into. Minting its id here rather
  // than letting the editor do it keeps the freshly-opened document identical to what was
  // loaded, so merely visiting a page never writes a row.
  return { type: 'doc', content: [{ type: 'paragraph', attrs: { blockId: crypto.randomUUID() } }] };
}

export default function PageEditor({ pageId, onSaved }: { pageId: string; onSaved: () => void }) {
  const [loadedDocument, setLoadedDocument] = useState<DocumentNode | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoadedDocument(null);
    setLoadError(null);

    pagesApi
      .getDocument(pageId)
      .then((doc) => {
        if (cancelled) return;
        setLoadedDocument(doc.content?.length ? doc : emptyDocument());
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : 'Failed to load');
      });

    return () => {
      cancelled = true;
    };
  }, [pageId]);

  if (loadError) {
    return <p className={styles.emptyNote}>Couldn't load this page's content: {loadError}</p>;
  }

  if (!loadedDocument) {
    return <p className={styles.emptyNote}>Loading…</p>;
  }

  return <PageBody pageId={pageId} initialDocument={loadedDocument} onSaved={onSaved} />;
}

function PageBody({
  pageId,
  initialDocument,
  onSaved,
}: {
  pageId: string;
  initialDocument: DocumentNode;
  onSaved: () => void;
}) {
  const [saveFailed, setSaveFailed] = useState(false);

  const savedRef = useRef(onSaved);
  savedRef.current = onSaved;

  const save = useCallback(
    (doc: DocumentNode, keepalive: boolean) =>
      pagesApi.saveDocument(pageId, doc, keepalive).then(
        () => {
          setSaveFailed(false);
          savedRef.current();
        },
        (err) => {
          setSaveFailed(true);
          throw err;
        },
      ),
    [pageId],
  );

  const queueSave = useAutosave(save);

  const editor = useEditor({
    // Paragraphs, bullets and toggles. ListItem brings the Tab / Shift+Tab bindings with it.
    extensions: [
      Document,
      Paragraph,
      Text,
      BulletList,
      ListItem,
      Toggle,
      ToggleSummary,
      ToggleBody,
      UndoRedo,
      BlockId,
    ],
    content: initialDocument,
    onUpdate: ({ editor }) => queueSave(editor.getJSON() as DocumentNode),
    editorProps: { attributes: { class: styles.editor } },
  });

  return (
    <>
      {saveFailed && (
        <p className={styles.saveWarning}>
          Couldn't save your last change — it'll be retried as you keep writing, and again when you leave this page.
        </p>
      )}
      <EditorContent editor={editor} />
    </>
  );
}

/**
 * Autosave, no save button. Writing settles 800ms after typing stops; a stretch of typing that
 * never settles still reaches the server every 5s; and whatever is still pending is flushed when
 * the page is left or the tab closes, so leaving never costs the last thing written.
 */
function useAutosave(save: (doc: DocumentNode, keepalive: boolean) => Promise<void>) {
  const pendingRef = useRef<DocumentNode | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const ceilingRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const saveRef = useRef(save);
  saveRef.current = save;

  const flush = useCallback((keepalive: boolean) => {
    const pending = pendingRef.current;
    if (!pending) return;

    pendingRef.current = null;
    clearTimeout(debounceRef.current);
    debounceRef.current = undefined;
    clearTimeout(ceilingRef.current);
    ceilingRef.current = undefined;

    // A rejected save leaves that writing nowhere else, so it goes back in the pending slot to be
    // sent again — unless something newer has landed there meanwhile, which supersedes it.
    saveRef.current(pending, keepalive).catch(() => {
      pendingRef.current ??= pending;
    });
  }, []);

  const queueSave = useCallback(
    (doc: DocumentNode) => {
      pendingRef.current = doc;

      clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => flush(false), AUTOSAVE_DEBOUNCE_MS);

      // Armed on the clean-to-dirty edge only, and cleared by a flush, so it is a ceiling on how
      // long unsaved writing can exist rather than a repeating timer.
      ceilingRef.current ??= setTimeout(() => flush(false), AUTOSAVE_CEILING_MS);
    },
    [flush],
  );

  useEffect(() => {
    // keepalive is what lets a request survive the tab closing, but it caps the body at 64KB.
    // Only the tab-close path needs it — a request started on a route change outlives this
    // component on its own, and shouldn't inherit that ceiling.
    const flushOnUnload = () => flush(true);
    window.addEventListener('beforeunload', flushOnUnload);
    return () => {
      window.removeEventListener('beforeunload', flushOnUnload);
      flush(false);
    };
  }, [flush]);

  return queueSave;
}
