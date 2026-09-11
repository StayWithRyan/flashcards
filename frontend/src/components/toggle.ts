import { InputRule, Node, mergeAttributes } from '@tiptap/core';
import { TextSelection } from '@tiptap/pm/state';
import styles from '../Dashboard.module.css';

/**
 * A collapsible block: a summary line and a body that nests freely. The summary is a real
 * editable node rather than a string attribute, so marks, selection and caret movement between
 * summary and body work without special-casing.
 */
export const Toggle = Node.create({
  name: 'toggle',
  group: 'block',
  content: 'toggleSummary toggleBody',
  defining: true,

  addAttributes() {
    return {
      open: {
        default: true,
        parseHTML: (element) => element.getAttribute('data-open') !== 'false',
        renderHTML: (attributes) => ({ 'data-open': String(attributes.open) }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="toggle"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'toggle' }), 0];
  },

  addNodeView() {
    return ({ node, getPos, editor }) => {
      let current = node;

      const dom = document.createElement('div');
      dom.dataset.type = 'toggle';
      dom.className = styles.toggle;

      const chevron = document.createElement('button');
      chevron.type = 'button';
      chevron.contentEditable = 'false';
      chevron.className = styles.toggleChevron;
      chevron.textContent = '▶';
      chevron.setAttribute('aria-label', 'Collapse or expand');

      const content = document.createElement('div');
      content.className = styles.toggleContent;

      dom.append(chevron, content);

      const paint = () => {
        dom.dataset.open = String(current.attrs.open);
      };
      paint();

      // mousedown would move the selection into the toggle before the click lands.
      chevron.addEventListener('mousedown', (event) => event.preventDefault());
      chevron.addEventListener('click', (event) => {
        event.preventDefault();
        const pos = getPos();
        if (pos === undefined) return;
        editor.view.dispatch(editor.view.state.tr.setNodeAttribute(pos, 'open', !current.attrs.open));
      });

      return {
        dom,
        contentDOM: content,
        update: (updated) => {
          if (updated.type.name !== 'toggle') return false;
          current = updated;
          paint();
          return true;
        },
        ignoreMutation: (mutation) => mutation.target === chevron,
      };
    };
  },

  addInputRules() {
    return [
      new InputRule({
        find: /^>\s$/,
        handler: ({ state, chain, range }) => {
          // Check before touching anything: a handler that deletes the "> " and then bails would
          // eat the user's keystrokes, and one that builds a toggle where the schema forbids it
          // (a bullet's first child must be a paragraph) throws.
          const $start = state.doc.resolve(range.from);
          if ($start.parent.type.name !== 'paragraph') return;

          const index = $start.index(-1);
          if (!$start.node(-1).canReplaceWith(index, index + 1, state.schema.nodes.toggle)) return;

          chain()
            .deleteRange(range)
            .command(({ tr, dispatch, editor }) => {
              if (!dispatch) return true;

              const { $from } = tr.selection;
              if ($from.parent.type.name !== 'paragraph') return false;

              const { toggle, toggleSummary, toggleBody, paragraph } = editor.schema.nodes;
              const from = $from.before();
              const to = $from.after();

              tr.replaceWith(
                from,
                to,
                toggle.create({ open: true }, [
                  toggleSummary.create(null, $from.parent.content),
                  toggleBody.create(null, paragraph.create()),
                ]),
              );
              tr.setSelection(TextSelection.near(tr.doc.resolve(from + 1)));
              return true;
            })
            .run();
        },
      }),
    ];
  },

  addKeyboardShortcuts() {
    return {
      // Enter on the summary line moves into the body rather than splitting the toggle in half.
      Enter: () =>
        this.editor.commands.command(({ state, tr, dispatch }) => {
          const { $from, empty } = state.selection;
          if (!empty || $from.parent.type.name !== 'toggleSummary') return false;
          if (!dispatch) return true;

          const bodyStart = $from.after($from.depth);
          tr.setSelection(TextSelection.near(tr.doc.resolve(bodyStart), 1));
          return true;
        }),

      Backspace: () =>
        this.editor.commands.command(({ state, tr, dispatch }) => {
          const { $from, empty } = state.selection;
          if (!empty || $from.parentOffset !== 0) return false;

          // At the very start of the summary: unwrap, keeping the summary's text and the whole
          // body. Deleting a written answer because the caret was one character too far left is
          // exactly the destruction this is here to prevent.
          if ($from.parent.type.name === 'toggleSummary') {
            if (!dispatch) return true;

            const toggle = $from.node(-1);
            const from = $from.before(-1);
            const to = $from.after(-1);
            const summary = toggle.child(0);
            const body = toggle.child(1);

            const replacement = [state.schema.nodes.paragraph.create(null, summary.content)];
            body.forEach((child) => replacement.push(child));

            tr.replaceWith(from, to, replacement);
            tr.setSelection(TextSelection.near(tr.doc.resolve(from + 1)));
            return true;
          }

          // At the start of the body's first block: step back onto the summary line instead of
          // merging the body into it.
          const parentDepth = $from.depth - 1;
          if (parentDepth < 0 || $from.node(parentDepth).type.name !== 'toggleBody') return false;
          if ($from.index(parentDepth) !== 0) return false;
          if (!dispatch) return true;

          const bodyStart = $from.before(parentDepth);
          tr.setSelection(TextSelection.near(tr.doc.resolve(bodyStart), -1));
          return true;
        }),
    };
  },
});

export const ToggleSummary = Node.create({
  name: 'toggleSummary',
  content: 'inline*',
  defining: true,

  parseHTML() {
    return [{ tag: 'div[data-type="toggle-summary"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'toggle-summary' }), 0];
  },
});

export const ToggleBody = Node.create({
  name: 'toggleBody',
  content: 'block+',
  defining: true,

  parseHTML() {
    return [{ tag: 'div[data-type="toggle-body"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'toggle-body' }), 0];
  },
});
