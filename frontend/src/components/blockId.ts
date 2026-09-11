import { Extension } from '@tiptap/core';
import { Plugin } from '@tiptap/pm/state';
import type { Transaction } from '@tiptap/pm/state';

/** Node types that are blocks, and so carry a Block Id. Grows as block types are added. */
const BLOCK_TYPES = ['paragraph', 'listItem', 'toggle'];

/**
 * A block whose own text lives in a wrapped child, paired with the type of that child. The wrapper
 * is not a block in its own right — a bullet is one block, however the editor's schema nests it.
 */
const CONTENT_CHILD_OF: Record<string, string> = { listItem: 'paragraph' };

interface Occurrence {
  pos: number;
  blockId: string | null;
}

interface Range {
  from: number;
  to: number;
}

/**
 * Where content arrived in this batch of transactions, in the new document's coordinates. Used
 * only to break ties between two blocks claiming the same id: the one that was already there
 * keeps it, and the one that just showed up gets a new one.
 */
function insertedRanges(transactions: readonly Transaction[]): Range[] {
  const ranges: Range[] = [];

  for (const transaction of transactions) {
    for (const step of transaction.steps) {
      const map = step.getMap();
      for (const range of ranges) {
        range.from = map.map(range.from, -1);
        range.to = map.map(range.to, 1);
      }
      map.forEach((_oldFrom, _oldTo, newFrom, newTo) => ranges.push({ from: newFrom, to: newTo }));
    }
  }

  return ranges;
}

/**
 * Block Ids are minted here, in the editor, at the moment a node is created — the server never
 * repairs a document. Re-minting the arriving half of any collision is what makes pasting a copy
 * produce an independent block, while rewording one, or cutting and pasting it elsewhere, leaves
 * its identity alone.
 */
export const BlockId = Extension.create({
  name: 'blockId',

  addGlobalAttributes() {
    return [
      {
        types: BLOCK_TYPES,
        attributes: {
          blockId: {
            default: null,
            parseHTML: (element) => element.getAttribute('data-block-id'),
            renderHTML: (attributes) =>
              attributes.blockId ? { 'data-block-id': attributes.blockId } : {},
          },
        },
      },
    ];
  },

  addProseMirrorPlugins() {
    return [
      new Plugin({
        appendTransaction(transactions, _oldState, newState) {
          if (!transactions.some((tr) => tr.docChanged)) return null;

          const occurrences: Occurrence[] = [];
          newState.doc.descendants((node, pos, parent, index) => {
            const isContentChild =
              index === 0 && parent !== null && CONTENT_CHILD_OF[parent.type.name] === node.type.name;

            if (BLOCK_TYPES.includes(node.type.name) && !isContentChild) {
              occurrences.push({ pos, blockId: (node.attrs.blockId as string | null) ?? null });
            }

            // Always descend: a block can hold other blocks, and every one of them needs an id.
            return true;
          });

          const claimants = new Map<string, number[]>();
          const needsId = new Set<number>();

          occurrences.forEach((occurrence, index) => {
            if (!occurrence.blockId) {
              needsId.add(index);
              return;
            }
            const existing = claimants.get(occurrence.blockId);
            if (existing) existing.push(index);
            else claimants.set(occurrence.blockId, [index]);
          });

          const arrived = insertedRanges(transactions);
          const hasJustArrived = (pos: number) => arrived.some((r) => pos >= r.from && pos < r.to);

          for (const indices of claimants.values()) {
            if (indices.length < 2) continue;

            const keep = indices.find((index) => !hasJustArrived(occurrences[index].pos)) ?? indices[0];
            for (const index of indices) {
              if (index !== keep) needsId.add(index);
            }
          }

          if (needsId.size === 0) return null;

          // Attribute changes don't move anything, so these positions all stay valid.
          const tr = newState.tr;
          for (const index of needsId) {
            tr.setNodeAttribute(occurrences[index].pos, 'blockId', crypto.randomUUID());
          }

          // Not an edit the user made, so it shouldn't cost them an undo step.
          return tr.setMeta('addToHistory', false);
        },
      }),
    ];
  },
});
