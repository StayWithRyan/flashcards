// PROTOTYPE — Variant C: BlockNote.
// Nothing custom here on purpose: BlockNote ships a `toggleListItem` block and gives
// every block a stable id already, so this variant shows what we get for free.

import { useEffect, useMemo, useState } from 'react';
import '@blocknote/core/fonts/inter.css';
import '@blocknote/mantine/style.css';
import { BlockNoteView } from '@blocknote/mantine';
import { useCreateBlockNote } from '@blocknote/react';
import type { PartialBlock } from '@blocknote/core';
import { SEED } from './seed';
import type { ExtractedToggle } from './seed';
import ToggleReadout from './ToggleReadout';
import styles from './prototype.module.css';

interface LooseBlock {
  id: string;
  type: string;
  content?: unknown;
  children?: LooseBlock[];
}

function inlineText(content: unknown): string {
  if (!Array.isArray(content)) return '';
  return content
    .map((span) => (span && typeof span === 'object' && 'text' in span ? String((span as { text: unknown }).text) : ''))
    .join('');
}

function blockText(block: LooseBlock): string {
  const own = inlineText(block.content);
  const nested = (block.children ?? []).map(blockText).filter(Boolean).join(' ');
  return [own, nested].filter(Boolean).join(' ');
}

function extractToggles(blocks: LooseBlock[]): ExtractedToggle[] {
  const found: ExtractedToggle[] = [];
  const walk = (list: LooseBlock[]) => {
    for (const block of list) {
      if (block.type === 'toggleListItem') {
        found.push({
          id: block.id,
          question: inlineText(block.content),
          answer: (block.children ?? []).map(blockText).join(' '),
        });
      }
      if (block.children) walk(block.children);
    }
  };
  walk(blocks);
  return found;
}

function seedBlocks(): PartialBlock[] {
  return SEED.map((block) => {
    if (block.kind === 'bullet') {
      return { type: 'bulletListItem', content: block.text } as PartialBlock;
    }
    if (block.kind === 'paragraph') {
      return { type: 'paragraph', content: block.text } as PartialBlock;
    }
    return {
      type: 'toggleListItem',
      content: block.text,
      children: (block.body ?? []).map((line) => ({ type: 'paragraph', content: line })),
    } as PartialBlock;
  });
}

export default function VariantC_BlockNote() {
  const [toggles, setToggles] = useState<ExtractedToggle[]>([]);
  const initialContent = useMemo(seedBlocks, []);
  const editor = useCreateBlockNote({ initialContent });

  useEffect(() => {
    setToggles(extractToggles(editor.document as unknown as LooseBlock[]));
  }, [editor]);

  return (
    <>
      <p className={styles.subtitle}>Variant C — BlockNote</p>
      <div className={styles.surface}>
        <BlockNoteView
          editor={editor}
          theme="light"
          onChange={() => setToggles(extractToggles(editor.document as unknown as LooseBlock[]))}
        />
      </div>
      <ToggleReadout toggles={toggles} />
    </>
  );
}
