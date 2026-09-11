import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import type { Transaction } from '@tiptap/pm/state';
import { Fragment, Slice } from '@tiptap/pm/model';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';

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
 * Every Block Id this document has carried since it was opened, which is not the same as the ids
 * it carries right now: a block that was cut, or deleted and then undone, is missing from the
 * document at the exact moment its id comes back, and it is still this document's block. Only an
 * id that was never here belongs to somewhere else.
 */
const localBlockIds = new PluginKey<Set<string>>('blockIdLocal');

function rememberBlockIds(doc: ProseMirrorNode, ids: Set<string>): Set<string> {
  doc.descendants((node) => {
    const blockId = node.attrs.blockId as string | null | undefined;
    if (blockId) ids.add(blockId);
    return true;
  });
  return ids;
}

/** A pasted toggle brings its children along, so every level needs looking at, not just the top. */
function remintForeignIds(fragment: Fragment, localIds: Set<string>): Fragment {
  const children: ProseMirrorNode[] = [];

  fragment.forEach((node) => {
    const content = remintForeignIds(node.content, localIds);
    const blockId = node.attrs.blockId as string | null | undefined;

    children.push(
      blockId && !localIds.has(blockId)
        ? node.type.create({ ...node.attrs, blockId: crypto.randomUUID() }, content, node.marks)
        : node.copy(content),
    );
  });

  return Fragment.fromArray(children);
}

/**
 * Block Ids are minted here, in the editor, at the moment a node is created — the server never
 * repairs a document. An id belongs to the document it first appeared in: blocks are stored per
 * page, so content pasted in from another page has to arrive with fresh ids or the server will
 * try to file it under ids that are already taken elsewhere. Within one document it is the
 * arriving half of a collision that gets re-minted, which is what makes pasting a copy produce an
 * independent block while rewording one, cutting and pasting it elsewhere, or undoing its
 * deletion leave its identity alone.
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
        key: localBlockIds,

        state: {
          init: (_config, state) => rememberBlockIds(state.doc, new Set<string>()),
          apply: (tr, ids) => (tr.docChanged ? rememberBlockIds(tr.doc, ids) : ids),
        },

        props: {
          // Cut and paste within one page runs through here too, which is why the test is
          // "has this document ever held that id" and not "does it hold it right now".
          transformPasted: (slice, view) => {
            const ids = localBlockIds.getState(view.state);
            if (!ids) return slice;
            return new Slice(remintForeignIds(slice.content, ids), slice.openStart, slice.openEnd);
          },
        },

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
