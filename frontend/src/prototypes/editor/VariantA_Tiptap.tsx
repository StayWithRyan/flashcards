// PROTOTYPE — Variant A: Tiptap (ProseMirror).
// Toggle is a custom node with two children (summary + body) so each is separately
// editable, a `blockId` attribute, and a plugin that assigns/repairs ids.

import { useMemo, useState } from 'react';
import { InputRule, Node, mergeAttributes } from '@tiptap/core';
import type { JSONContent } from '@tiptap/core';
import { EditorContent, NodeViewContent, NodeViewWrapper, ReactNodeViewRenderer, useEditor } from '@tiptap/react';
import type { ReactNodeViewProps } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Plugin, PluginKey, TextSelection } from '@tiptap/pm/state';
import type { EditorState, Transaction } from '@tiptap/pm/state';
import type { Node as PMNode } from '@tiptap/pm/model';
import { SEED, newBlockId } from './seed';
import type { ExtractedToggle } from './seed';
import ToggleReadout from './ToggleReadout';
import styles from './prototype.module.css';

// ---- the toggle node view ----

function ToggleView({ node, updateAttributes }: ReactNodeViewProps) {
  const open = node.attrs.open !== false;
  return (
    <NodeViewWrapper className={styles.ptToggle} data-open={String(open)} data-block-id={node.attrs.blockId}>
      <button
        type="button"
        className={styles.ptChevron}
        contentEditable={false}
        onClick={() => updateAttributes({ open: !open })}
        aria-label={open ? 'Collapse' : 'Expand'}
      >
        ▶
      </button>
      <NodeViewContent />
    </NodeViewWrapper>
  );
}

// ---- schema ----

const ToggleSummary = Node.create({
  name: 'toggleSummary',
  content: 'inline*',
  defining: true,
  selectable: false,
  parseHTML: () => [{ tag: 'div[data-toggle-summary]' }],
  renderHTML: ({ HTMLAttributes }) => [
    'div',
    mergeAttributes(HTMLAttributes, { 'data-toggle-summary': '', class: styles.ptToggleSummary }),
    0,
  ],
});

const ToggleBody = Node.create({
  name: 'toggleBody',
  content: 'block+',
  selectable: false,
  parseHTML: () => [{ tag: 'div[data-toggle-body]' }],
  renderHTML: ({ HTMLAttributes }) => [
    'div',
    mergeAttributes(HTMLAttributes, { 'data-toggle-body': '', class: styles.ptToggleBody }),
    0,
  ],
});

/** Turns the paragraph the caret is in into a toggle, moving its text into the summary. */
function applyToggleConversion(state: EditorState, tr: Transaction, willDispatch: boolean): boolean {
  const { $from } = state.selection;
  const depth = $from.depth;
  const parent = $from.node(depth);
  if (parent.type.name !== 'paragraph') return false;

  const { toggleBlock, toggleSummary, toggleBody, paragraph } = state.schema.nodes;
  if (!toggleBlock || !toggleSummary || !toggleBody || !paragraph) return false;

  const from = $from.before(depth);
  const to = $from.after(depth);

  if (willDispatch) {
    const created = toggleBlock.create({ blockId: newBlockId(), open: true }, [
      toggleSummary.create(null, parent.content),
      toggleBody.create(null, paragraph.create()),
    ]);
    tr.replaceWith(from, to, created);
    // +1 enters the toggle, +1 enters the summary, then past the text we just moved in.
    tr.setSelection(TextSelection.near(tr.doc.resolve(from + 2 + parent.content.size)));
  }
  return true;
}

const toggleIdsKey = new PluginKey('prototypeToggleIds');

const ToggleBlock = Node.create({
  name: 'toggleBlock',
  group: 'block',
  content: 'toggleSummary toggleBody',
  defining: true,

  addAttributes() {
    return {
      blockId: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-block-id'),
        renderHTML: (attributes) => (attributes.blockId ? { 'data-block-id': attributes.blockId } : {}),
      },
      open: {
        default: true,
        parseHTML: (element) => element.getAttribute('data-open') !== 'false',
        renderHTML: (attributes) => ({ 'data-open': String(attributes.open !== false) }),
      },
    };
  },

  parseHTML: () => [{ tag: 'div[data-toggle-block]' }],
  renderHTML: ({ HTMLAttributes }) => ['div', mergeAttributes(HTMLAttributes, { 'data-toggle-block': '' }), 0],

  addNodeView() {
    return ReactNodeViewRenderer(ToggleView);
  },

  addInputRules() {
    return [
      new InputRule({
        find: /^>\s$/,
        handler: ({ chain, range }) => {
          chain()
            .deleteRange(range)
            .command(({ state, tr, dispatch }) => applyToggleConversion(state, tr, Boolean(dispatch)))
            .run();
        },
      }),
    ];
  },

  addKeyboardShortcuts() {
    return {
      'Mod-Alt-t': () =>
        this.editor.commands.command(({ state, tr, dispatch }) => applyToggleConversion(state, tr, Boolean(dispatch))),
    };
  },

  // The whole point of the prototype: an id that is assigned once, survives every
  // edit to the text, and is regenerated when a toggle is duplicated by paste.
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: toggleIdsKey,
        appendTransaction: (transactions, _oldState, newState) => {
          if (!transactions.some((t) => t.docChanged)) return null;

          const seen = new Set<string>();
          const tr = newState.tr;
          let changed = false;

          newState.doc.descendants((node, pos) => {
            if (node.type.name !== 'toggleBlock') return;
            const id: unknown = node.attrs.blockId;
            if (typeof id === 'string' && id && !seen.has(id)) {
              seen.add(id);
              return;
            }
            const fresh = newBlockId();
            seen.add(fresh);
            tr.setNodeMarkup(pos, undefined, { ...node.attrs, blockId: fresh });
            changed = true;
          });

          return changed ? tr : null;
        },
      }),
    ];
  },
});

// ---- seed + extraction ----

const para = (text: string): JSONContent => ({
  type: 'paragraph',
  content: text ? [{ type: 'text', text }] : [],
});

function seedDoc(): JSONContent {
  const content: JSONContent[] = [];
  let bullets: JSONContent[] = [];
  const flush = () => {
    if (bullets.length > 0) {
      content.push({ type: 'bulletList', content: bullets });
      bullets = [];
    }
  };

  for (const block of SEED) {
    if (block.kind === 'bullet') {
      bullets.push({ type: 'listItem', content: [para(block.text)] });
      continue;
    }
    flush();
    if (block.kind === 'paragraph') {
      content.push(para(block.text));
    } else {
      content.push({
        type: 'toggleBlock',
        attrs: { blockId: newBlockId(), open: true },
        content: [
          { type: 'toggleSummary', content: [{ type: 'text', text: block.text }] },
          { type: 'toggleBody', content: (block.body ?? ['']).map(para) },
        ],
      });
    }
  }
  flush();
  return { type: 'doc', content };
}

function extractToggles(doc: PMNode): ExtractedToggle[] {
  const found: ExtractedToggle[] = [];
  doc.descendants((node) => {
    if (node.type.name !== 'toggleBlock') return;
    found.push({
      id: String(node.attrs.blockId ?? ''),
      question: node.childCount > 0 ? node.child(0).textContent : '',
      answer: node.childCount > 1 ? node.child(1).textContent : '',
    });
  });
  return found;
}

export default function VariantA_Tiptap() {
  const [toggles, setToggles] = useState<ExtractedToggle[]>([]);
  const content = useMemo(seedDoc, []);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [StarterKit, ToggleSummary, ToggleBody, ToggleBlock],
    content,
    editorProps: { attributes: { class: styles.surface } },
    onCreate: ({ editor: e }) => setToggles(extractToggles(e.state.doc)),
    onUpdate: ({ editor: e }) => setToggles(extractToggles(e.state.doc)),
  });

  return (
    <>
      <p className={styles.subtitle}>Variant A — Tiptap / ProseMirror</p>
      <EditorContent editor={editor} />
      <ToggleReadout toggles={toggles} />
    </>
  );
}
