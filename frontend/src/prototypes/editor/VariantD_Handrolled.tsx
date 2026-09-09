// PROTOTYPE — Variant D: hand-rolled contentEditable.
// One contentEditable element per block (not one for the whole document) — the only
// approach that stays sane without a library. Everything the other three give you for
// free is written out longhand here: caret restoration, block merging, and undo.
//
// This variant exists to be compared against, not to win. If it does win, the cost is
// that every future feature lands in this file.

import { useEffect, useRef, useState } from 'react';
import { SEED, newBlockId } from './seed';
import type { ExtractedToggle } from './seed';
import ToggleReadout from './ToggleReadout';
import styles from './prototype.module.css';

type Kind = 'paragraph' | 'bullet' | 'toggle';

interface DBlock {
  id: string;
  kind: Kind;
  text: string;
  open: boolean;
  /** Set when this block lives inside a toggle's body. One level of nesting only. */
  parentId: string | null;
  /** Bumped only when the DOM text must be rewritten — typing never bumps it, so the
   * caret survives. This is the whole trick that keeps contentEditable usable. */
  rev: number;
}

interface Caret {
  id: string;
  offset: number;
}

function makeBlock(kind: Kind, text: string, parentId: string | null = null): DBlock {
  return { id: newBlockId(), kind, text, open: true, parentId, rev: 0 };
}

function seedBlocks(): DBlock[] {
  const blocks: DBlock[] = [];
  for (const block of SEED) {
    if (block.kind === 'toggle') {
      const toggle = makeBlock('toggle', block.text);
      blocks.push(toggle);
      for (const line of block.body ?? ['']) blocks.push(makeBlock('paragraph', line, toggle.id));
      continue;
    }
    blocks.push(makeBlock(block.kind, block.text));
  }
  return blocks;
}

// ---- caret plumbing ----

function caretOffset(el: HTMLElement): number {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return 0;
  const range = selection.getRangeAt(0);
  const measured = range.cloneRange();
  measured.selectNodeContents(el);
  measured.setEnd(range.endContainer, range.endOffset);
  return measured.toString().length;
}

function setCaret(el: HTMLElement, offset: number): void {
  const selection = window.getSelection();
  if (!selection) return;
  const range = document.createRange();
  const textNode = el.firstChild;
  if (textNode && textNode.nodeType === Node.TEXT_NODE) {
    const length = textNode.textContent?.length ?? 0;
    range.setStart(textNode, Math.max(0, Math.min(offset, length)));
  } else {
    range.setStart(el, 0);
  }
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
  el.focus();
}

// ---- one editable row ----

interface RowProps {
  block: DBlock;
  placeholder: string;
  registerRef: (id: string, el: HTMLDivElement | null) => void;
  onInput: (id: string, text: string) => void;
  onKeyDown: (event: React.KeyboardEvent<HTMLDivElement>, block: DBlock) => void;
}

function Row({ block, placeholder, registerRef, onInput, onKeyDown }: RowProps) {
  const ref = useRef<HTMLDivElement | null>(null);

  // Only writes to the DOM when rev changes, never on every keystroke.
  useEffect(() => {
    const el = ref.current;
    if (el && el.textContent !== block.text) el.textContent = block.text;
  }, [block.rev, block.text]);

  return (
    <div
      ref={(el) => {
        ref.current = el;
        registerRef(block.id, el);
        if (el && el.textContent === '' && block.text !== '') el.textContent = block.text;
      }}
      className={block.kind === 'toggle' ? styles.ptToggleSummary : styles.dText}
      contentEditable
      suppressContentEditableWarning
      data-empty={block.text === '' ? 'true' : 'false'}
      data-placeholder={placeholder}
      onInput={(e) => onInput(block.id, e.currentTarget.textContent ?? '')}
      onKeyDown={(e) => onKeyDown(e, block)}
    />
  );
}

export default function VariantD_Handrolled() {
  const [blocks, setBlocks] = useState<DBlock[]>(seedBlocks);
  const refs = useRef(new Map<string, HTMLDivElement | null>());
  const pendingCaret = useRef<Caret | null>(null);
  const undoStack = useRef<DBlock[][]>([]);

  useEffect(() => {
    const caret = pendingCaret.current;
    if (!caret) return;
    pendingCaret.current = null;
    const el = refs.current.get(caret.id);
    if (el) setCaret(el, caret.offset);
  });

  const registerRef = (id: string, el: HTMLDivElement | null) => {
    if (el) refs.current.set(id, el);
    else refs.current.delete(id);
  };

  const pushUndo = (snapshot: DBlock[]) => {
    undoStack.current.push(snapshot.map((b) => ({ ...b })));
    if (undoStack.current.length > 50) undoStack.current.shift();
  };

  const onInput = (id: string, text: string) => {
    // No rev bump: the DOM already has the text, React must not write it back.
    setBlocks((prev) => prev.map((b) => (b.id === id ? { ...b, text } : b)));
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>, block: DBlock) => {
    const el = event.currentTarget;
    const offset = caretOffset(el);
    const text = el.textContent ?? '';

    // ---- undo ----
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      const previous = undoStack.current.pop();
      if (previous) setBlocks(previous.map((b) => ({ ...b, rev: b.rev + 1 })));
      return;
    }

    // ---- "- " / "> " conversion ----
    if (event.key === ' ' && offset === 1 && (text === '-' || text === '>')) {
      event.preventDefault();
      pushUndo(blocks);
      const kind: Kind = text === '-' ? 'bullet' : 'toggle';
      setBlocks((prev) => {
        const next = prev.map((b) => (b.id === block.id ? { ...b, kind, text: '', rev: b.rev + 1 } : b));
        if (kind !== 'toggle') return next;
        const index = next.findIndex((b) => b.id === block.id);
        next.splice(index + 1, 0, makeBlock('paragraph', '', block.id));
        return next;
      });
      pendingCaret.current = { id: block.id, offset: 0 };
      return;
    }

    // ---- Enter ----
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      pushUndo(blocks);
      const tail = text.slice(offset);

      setBlocks((prev) => {
        const index = prev.findIndex((b) => b.id === block.id);
        if (index === -1) return prev;
        const next = prev.map((b) => (b.id === block.id ? { ...b, text: text.slice(0, offset), rev: b.rev + 1 } : b));

        // Splitting a toggle summary drops the caret into the top of its body.
        if (block.kind === 'toggle') {
          const created = makeBlock('paragraph', tail, block.id);
          next.splice(index + 1, 0, created);
          pendingCaret.current = { id: created.id, offset: 0 };
          return next;
        }

        // Enter on an empty nested block pops back out to the top level.
        if (block.parentId !== null && text === '') {
          const parentIndex = next.findIndex((b) => b.id === block.parentId);
          const lastChild = next.reduce((acc, b, i) => (b.parentId === block.parentId ? i : acc), parentIndex);
          const created = makeBlock('paragraph', '', null);
          next.splice(index, 1);
          next.splice(lastChild, 0, created);
          pendingCaret.current = { id: created.id, offset: 0 };
          return next;
        }

        const created = makeBlock(block.kind === 'bullet' && text === '' ? 'paragraph' : block.kind, tail, block.parentId);
        next.splice(index + 1, 0, created);
        pendingCaret.current = { id: created.id, offset: 0 };
        return next;
      });
      return;
    }

    // ---- Backspace at the start of a block ----
    if (event.key === 'Backspace' && offset === 0) {
      // A bullet or nested block first degrades to a plain paragraph.
      if (block.kind === 'bullet') {
        event.preventDefault();
        pushUndo(blocks);
        setBlocks((prev) => prev.map((b) => (b.id === block.id ? { ...b, kind: 'paragraph' } : b)));
        pendingCaret.current = { id: block.id, offset: 0 };
        return;
      }

      // Backspace in a toggle summary unwraps the toggle back into prose.
      if (block.kind === 'toggle') {
        event.preventDefault();
        pushUndo(blocks);
        setBlocks((prev) =>
          prev.map((b) => {
            if (b.id === block.id) return { ...b, kind: 'paragraph', open: true, rev: b.rev + 1 };
            if (b.parentId === block.id) return { ...b, parentId: null };
            return b;
          })
        );
        pendingCaret.current = { id: block.id, offset: 0 };
        return;
      }

      event.preventDefault();
      pushUndo(blocks);
      setBlocks((prev) => {
        const index = prev.findIndex((b) => b.id === block.id);
        if (index <= 0) return prev;
        const previous = prev[index - 1];
        const joinAt = previous.text.length;
        const next = prev
          .map((b) => (b.id === previous.id ? { ...b, text: b.text + text, rev: b.rev + 1 } : b))
          .filter((b) => b.id !== block.id);
        pendingCaret.current = { id: previous.id, offset: joinAt };
        return next;
      });
      return;
    }

    // ---- Tab: nest into the toggle immediately above ----
    if (event.key === 'Tab') {
      event.preventDefault();
      pushUndo(blocks);
      setBlocks((prev) => {
        const index = prev.findIndex((b) => b.id === block.id);
        if (index <= 0) return prev;
        if (event.shiftKey) {
          return prev.map((b) => (b.id === block.id ? { ...b, parentId: null } : b));
        }
        const above = prev[index - 1];
        const host = above.kind === 'toggle' ? above.id : above.parentId;
        if (host === null) return prev;
        return prev.map((b) => (b.id === block.id ? { ...b, parentId: host } : b));
      });
      pendingCaret.current = { id: block.id, offset };
    }
  };

  const setOpen = (id: string, open: boolean) => {
    setBlocks((prev) => prev.map((b) => (b.id === id ? { ...b, open } : b)));
  };

  const childrenOf = (id: string) => blocks.filter((b) => b.parentId === id);

  const toggles: ExtractedToggle[] = blocks
    .filter((b) => b.kind === 'toggle')
    .map((b) => ({
      id: b.id,
      question: b.text,
      answer: childrenOf(b.id)
        .map((c) => c.text)
        .join(' '),
    }));

  return (
    <>
      <p className={styles.subtitle}>Variant D — hand-rolled contentEditable</p>
      <div className={styles.surface}>
        {blocks
          .filter((b) => b.parentId === null)
          .map((block) => {
            if (block.kind !== 'toggle') {
              return (
                <div className={styles.dRow} key={block.id}>
                  {block.kind === 'bullet' && <span className={styles.dBullet}>•</span>}
                  <Row
                    block={block}
                    placeholder="Type “- ” or “> ” to start a block…"
                    registerRef={registerRef}
                    onInput={onInput}
                    onKeyDown={onKeyDown}
                  />
                </div>
              );
            }

            return (
              <div className={styles.ptToggle} data-open={String(block.open)} key={block.id}>
                <button
                  type="button"
                  className={styles.ptChevron}
                  onClick={() => setOpen(block.id, !block.open)}
                  aria-label={block.open ? 'Collapse' : 'Expand'}
                >
                  ▶
                </button>
                <Row
                  block={block}
                  placeholder="Question…"
                  registerRef={registerRef}
                  onInput={onInput}
                  onKeyDown={onKeyDown}
                />
                <div className={styles.ptToggleBody} data-toggle-body="">
                  {childrenOf(block.id).map((child) => (
                    <div className={styles.dRow} key={child.id}>
                      {child.kind === 'bullet' && <span className={styles.dBullet}>•</span>}
                      <Row
                        block={child}
                        placeholder="Answer…"
                        registerRef={registerRef}
                        onInput={onInput}
                        onKeyDown={onKeyDown}
                      />
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
      </div>
      <p className={styles.dHint}>
        Undo here is a coarse snapshot stack (Ctrl+Z), not per-character — that difference is the point.
      </p>
      <ToggleReadout toggles={toggles} />
    </>
  );
}
