// PROTOTYPE — Variant B: Lexical.
// Three custom ElementNodes (toggle / summary / body) so summary and body are
// separately editable, a blockId on the toggle, and an update listener that
// re-issues ids when a paste duplicates one.

import { useState } from 'react';
import { LexicalComposer } from '@lexical/react/LexicalComposer';
import { RichTextPlugin } from '@lexical/react/LexicalRichTextPlugin';
import { ContentEditable } from '@lexical/react/LexicalContentEditable';
import { HistoryPlugin } from '@lexical/react/LexicalHistoryPlugin';
import { ListPlugin } from '@lexical/react/LexicalListPlugin';
import { TabIndentationPlugin } from '@lexical/react/LexicalTabIndentationPlugin';
import { LexicalErrorBoundary } from '@lexical/react/LexicalErrorBoundary';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { ListItemNode, ListNode, INSERT_UNORDERED_LIST_COMMAND, $createListNode, $createListItemNode } from '@lexical/list';
import {
  $applyNodeReplacement,
  $createParagraphNode,
  $createTextNode,
  $getNearestNodeFromDOMNode,
  $getNodeByKey,
  $getRoot,
  $getSelection,
  $isElementNode,
  $isParagraphNode,
  $isRangeSelection,
  COMMAND_PRIORITY_LOW,
  ElementNode,
  KEY_SPACE_COMMAND,
} from 'lexical';
import type { LexicalNode, NodeKey, ParagraphNode, SerializedElementNode, Spread } from 'lexical';
import { useEffect } from 'react';
import { SEED, newBlockId } from './seed';
import type { ExtractedToggle } from './seed';
import ToggleReadout from './ToggleReadout';
import styles from './prototype.module.css';

// ---- nodes ----

type SerializedToggleNode = Spread<{ blockId: string; open: boolean }, SerializedElementNode>;

class ToggleNode extends ElementNode {
  __blockId: string;
  __open: boolean;

  constructor(blockId?: string, open = true, key?: NodeKey) {
    super(key);
    this.__blockId = blockId ?? newBlockId();
    this.__open = open;
  }

  static getType(): string {
    return 'prototype-toggle';
  }

  static clone(node: ToggleNode): ToggleNode {
    return new ToggleNode(node.__blockId, node.__open, node.__key);
  }

  static importJSON(serializedNode: SerializedToggleNode): ToggleNode {
    return $createToggleNode(serializedNode.blockId, serializedNode.open);
  }

  exportJSON(): SerializedToggleNode {
    return { ...super.exportJSON(), blockId: this.getBlockId(), open: this.isOpen() };
  }

  createDOM(): HTMLElement {
    const dom = document.createElement('div');
    dom.className = styles.ptToggle;
    dom.dataset.open = String(this.__open);
    dom.dataset.blockId = this.__blockId;

    const chevron = document.createElement('button');
    chevron.type = 'button';
    chevron.className = styles.ptChevron;
    chevron.textContent = '▶';
    chevron.setAttribute('data-chevron', '');
    chevron.contentEditable = 'false';
    dom.appendChild(chevron);

    return dom;
  }

  updateDOM(prevNode: ToggleNode, dom: HTMLElement): boolean {
    if (prevNode.__open !== this.__open) dom.dataset.open = String(this.__open);
    if (prevNode.__blockId !== this.__blockId) dom.dataset.blockId = this.__blockId;
    return false;
  }

  /** Keeps the reconciler's hands off the chevron: managed children start after it. */
  getDOMSlot(element: HTMLElement) {
    const chevron = element.querySelector('[data-chevron]');
    const slot = super.getDOMSlot(element);
    return chevron ? slot.withAfter(chevron) : slot;
  }

  getBlockId(): string {
    return this.getLatest().__blockId;
  }

  setBlockId(id: string): void {
    this.getWritable().__blockId = id;
  }

  isOpen(): boolean {
    return this.getLatest().__open;
  }

  toggleOpen(): void {
    const writable = this.getWritable();
    writable.__open = !writable.__open;
  }

  canBeEmpty(): boolean {
    return false;
  }
}

class ToggleSummaryNode extends ElementNode {
  static getType(): string {
    return 'prototype-toggle-summary';
  }

  static clone(node: ToggleSummaryNode): ToggleSummaryNode {
    return new ToggleSummaryNode(node.__key);
  }

  static importJSON(): ToggleSummaryNode {
    return $createToggleSummaryNode();
  }

  exportJSON(): SerializedElementNode {
    return { ...super.exportJSON(), type: 'prototype-toggle-summary' };
  }

  createDOM(): HTMLElement {
    const dom = document.createElement('div');
    dom.className = styles.ptToggleSummary;
    dom.setAttribute('data-toggle-summary', '');
    return dom;
  }

  updateDOM(): boolean {
    return false;
  }

  /** Enter in the summary drops the caret into the body rather than splitting the toggle. */
  insertNewAfter(): LexicalNode | null {
    const toggle = this.getParent();
    if (!(toggle instanceof ToggleNode)) return null;
    const body = toggle.getChildren()[1];
    if (!(body instanceof ToggleBodyNode)) return null;

    const first = body.getFirstChild();
    if (first !== null && first.getTextContent() === '') return first;

    const paragraph = $createParagraphNode();
    if (first !== null) first.insertBefore(paragraph);
    else body.append(paragraph);
    return paragraph;
  }

  collapseAtStart(): boolean {
    // Backspace at the very start of a summary unwraps the whole toggle back to prose.
    const toggle = this.getParent();
    if (!(toggle instanceof ToggleNode)) return false;

    const paragraph = $createParagraphNode();
    this.getChildren().forEach((child) => paragraph.append(child));
    toggle.insertBefore(paragraph);

    const body = toggle.getChildren()[1];
    if (body instanceof ToggleBodyNode) {
      let cursor: LexicalNode = paragraph;
      body.getChildren().forEach((child) => {
        cursor.insertAfter(child);
        cursor = child;
      });
    }
    toggle.remove();
    paragraph.selectStart();
    return true;
  }
}

class ToggleBodyNode extends ElementNode {
  static getType(): string {
    return 'prototype-toggle-body';
  }

  static clone(node: ToggleBodyNode): ToggleBodyNode {
    return new ToggleBodyNode(node.__key);
  }

  static importJSON(): ToggleBodyNode {
    return $createToggleBodyNode();
  }

  exportJSON(): SerializedElementNode {
    return { ...super.exportJSON(), type: 'prototype-toggle-body' };
  }

  createDOM(): HTMLElement {
    const dom = document.createElement('div');
    dom.className = styles.ptToggleBody;
    dom.setAttribute('data-toggle-body', '');
    return dom;
  }

  updateDOM(): boolean {
    return false;
  }

  canBeEmpty(): boolean {
    return false;
  }
}

function $createToggleNode(blockId?: string, open = true): ToggleNode {
  return $applyNodeReplacement(new ToggleNode(blockId, open));
}

function $createToggleSummaryNode(): ToggleSummaryNode {
  return $applyNodeReplacement(new ToggleSummaryNode());
}

function $createToggleBodyNode(): ToggleBodyNode {
  return $applyNodeReplacement(new ToggleBodyNode());
}

// ---- conversion + extraction ----

function $paragraphToToggle(paragraph: ParagraphNode): void {
  const summary = $createToggleSummaryNode();
  paragraph.getChildren().forEach((child) => summary.append(child));

  const body = $createToggleBodyNode();
  body.append($createParagraphNode());

  const toggle = $createToggleNode();
  toggle.append(summary, body);
  paragraph.replace(toggle);
  summary.selectEnd();
}

function $currentParagraph(): ParagraphNode | null {
  const selection = $getSelection();
  if (!$isRangeSelection(selection) || !selection.isCollapsed()) return null;
  const node = selection.anchor.getNode();
  if ($isParagraphNode(node)) return node;
  const parent = node.getParent();
  return parent !== null && $isParagraphNode(parent) ? parent : null;
}

function $extractToggles(): ExtractedToggle[] {
  const found: ExtractedToggle[] = [];
  const walk = (node: LexicalNode) => {
    if (node instanceof ToggleNode) {
      const [summary, body] = node.getChildren();
      found.push({
        id: node.getBlockId(),
        question: summary?.getTextContent() ?? '',
        answer: body?.getTextContent() ?? '',
      });
    }
    if ($isElementNode(node)) node.getChildren().forEach(walk);
  };
  $getRoot().getChildren().forEach(walk);
  return found;
}

// ---- plugins ----

function TogglePlugin({ onToggles }: { onToggles: (toggles: ExtractedToggle[]) => void }) {
  const [editor] = useLexicalComposerContext();

  useEffect(() => {
    const unregisterClick = editor.registerRootListener((root, prevRoot) => {
      const onClick = (event: MouseEvent) => {
        const target = event.target as HTMLElement | null;
        const chevron = target?.closest('[data-chevron]');
        if (!chevron) return;
        event.preventDefault();
        editor.update(() => {
          const node = $getNearestNodeFromDOMNode(chevron);
          const toggle = node instanceof ToggleNode ? node : node?.getParent();
          if (toggle instanceof ToggleNode) toggle.toggleOpen();
        });
      };
      prevRoot?.removeEventListener('click', onClick);
      root?.addEventListener('click', onClick);
    });

    // "- " and "> " shortcuts. Lexical has no built-in markdown input rules without
    // @lexical/markdown, so the space key is intercepted directly.
    const unregisterSpace = editor.registerCommand(
      KEY_SPACE_COMMAND,
      () => {
        const paragraph = $currentParagraph();
        if (paragraph === null) return false;
        const text = paragraph.getTextContent();
        if (text !== '-' && text !== '>') return false;

        paragraph.clear();
        if (text === '>') {
          $paragraphToToggle(paragraph);
        } else {
          editor.dispatchCommand(INSERT_UNORDERED_LIST_COMMAND, undefined);
        }
        return true;
      },
      COMMAND_PRIORITY_LOW
    );

    // Paste clones a toggle's blockId along with it, so duplicates are repaired in a
    // second pass. Settles after one extra update because the fix removes the dupes.
    const unregisterUpdate = editor.registerUpdateListener(({ editorState }) => {
      const duplicates: NodeKey[] = [];
      let extracted: ExtractedToggle[] = [];

      editorState.read(() => {
        const seen = new Set<string>();
        const walk = (node: LexicalNode) => {
          if (node instanceof ToggleNode) {
            const id = node.getBlockId();
            if (seen.has(id)) duplicates.push(node.getKey());
            else seen.add(id);
          }
          if ($isElementNode(node)) node.getChildren().forEach(walk);
        };
        $getRoot().getChildren().forEach(walk);
        extracted = $extractToggles();
      });

      if (duplicates.length > 0) {
        editor.update(() => {
          duplicates.forEach((key) => {
            const node = $getNodeByKey(key);
            if (node instanceof ToggleNode) node.setBlockId(newBlockId());
          });
        });
        return;
      }

      onToggles(extracted);
    });

    return () => {
      unregisterClick();
      unregisterSpace();
      unregisterUpdate();
    };
  }, [editor, onToggles]);

  return null;
}

// ---- seed ----

function seedEditorState(): void {
  const root = $getRoot();
  root.clear();

  let list: ListNode | null = null;
  for (const block of SEED) {
    if (block.kind === 'bullet') {
      if (list === null) {
        list = $createListNode('bullet');
        root.append(list);
      }
      const item = $createListItemNode();
      item.append($createTextNode(block.text));
      list.append(item);
      continue;
    }
    list = null;

    if (block.kind === 'paragraph') {
      const paragraph = $createParagraphNode();
      paragraph.append($createTextNode(block.text));
      root.append(paragraph);
      continue;
    }

    const summary = $createToggleSummaryNode();
    summary.append($createTextNode(block.text));
    const body = $createToggleBodyNode();
    for (const line of block.body ?? ['']) {
      const paragraph = $createParagraphNode();
      if (line) paragraph.append($createTextNode(line));
      body.append(paragraph);
    }
    const toggle = $createToggleNode();
    toggle.append(summary, body);
    root.append(toggle);
  }
}

export default function VariantB_Lexical() {
  const [toggles, setToggles] = useState<ExtractedToggle[]>([]);

  return (
    <>
      <p className={styles.subtitle}>Variant B — Lexical</p>
      <LexicalComposer
        initialConfig={{
          namespace: 'prototype-lexical',
          nodes: [ToggleNode, ToggleSummaryNode, ToggleBodyNode, ListNode, ListItemNode],
          editorState: seedEditorState,
          onError: (error: Error) => console.error(error),
          theme: {},
        }}
      >
        <RichTextPlugin
          contentEditable={<ContentEditable className={styles.surface} />}
          ErrorBoundary={LexicalErrorBoundary}
        />
        <HistoryPlugin />
        <ListPlugin />
        <TabIndentationPlugin />
        <TogglePlugin onToggles={setToggles} />
      </LexicalComposer>
      <ToggleReadout toggles={toggles} />
    </>
  );
}
