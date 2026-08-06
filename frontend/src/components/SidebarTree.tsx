import { useState } from 'react';
import type { Topic, Flashcard } from '../types';
import { childTopicsOf, cardsForSubtreeOf } from './treeHelpers';
import { isDue } from '../dateUtils';
import styles from '../Dashboard.module.css';

interface SidebarTreeProps {
  topics: Topic[];
  flashcards: Flashcard[];
  roots: Topic[];
  depth: number;
  expanded: Set<string>;
  /** null = no filter active, show everything. Otherwise: ids that must remain visible (matches + their ancestors). */
  visibleIds: Set<string> | null;
  selectedId: string | null;
  onToggle: (id: string) => void;
  onSelect: (id: string) => void;
  onOpenMenu: (e: React.MouseEvent, topicId: string) => void;
  onDropTopicOnTopic: (draggedTopicId: string, targetTopicId: string) => void;
  onDropCardOnTopic: (cardId: string, targetTopicId: string) => void;
}

export default function SidebarTree(props: SidebarTreeProps) {
  const { topics, flashcards, roots, depth, expanded, visibleIds, selectedId, onToggle } = props;
  const visibleRoots = visibleIds ? roots.filter((t) => visibleIds.has(t.id)) : roots;
  if (visibleRoots.length === 0) return null;

  return (
    <div className={styles.treeList}>
      {visibleRoots.map((topic) => {
        const children = childTopicsOf(topics, topic.id);
        const hasChildren = children.length > 0;
        // While filtering, force-expand every visible branch so matches are never hidden behind a collapsed ancestor.
        const isOpen = visibleIds ? true : expanded.has(topic.id);
        const dueCount = cardsForSubtreeOf(topics, flashcards, topic.id).filter((f) => isDue(f)).length;

        return (
          <div key={topic.id}>
            <TreeRow
              topic={topic}
              depth={depth}
              hasChildren={hasChildren}
              isOpen={isOpen}
              isSelected={selectedId === topic.id}
              dueCount={dueCount}
              onToggle={onToggle}
              onSelect={props.onSelect}
              onOpenMenu={props.onOpenMenu}
              onDropTopicOnTopic={props.onDropTopicOnTopic}
              onDropCardOnTopic={props.onDropCardOnTopic}
            />

            {hasChildren && isOpen && (
              <SidebarTree {...props} roots={children} depth={depth + 1} />
            )}
          </div>
        );
      })}
    </div>
  );
}

interface TreeRowProps {
  topic: Topic;
  depth: number;
  hasChildren: boolean;
  isOpen: boolean;
  isSelected: boolean;
  dueCount: number;
  onToggle: (id: string) => void;
  onSelect: (id: string) => void;
  onOpenMenu: (e: React.MouseEvent, topicId: string) => void;
  onDropTopicOnTopic: (draggedTopicId: string, targetTopicId: string) => void;
  onDropCardOnTopic: (cardId: string, targetTopicId: string) => void;
}

function TreeRow({
  topic,
  depth,
  hasChildren,
  isOpen,
  isSelected,
  dueCount,
  onToggle,
  onSelect,
  onOpenMenu,
  onDropTopicOnTopic,
  onDropCardOnTopic,
}: TreeRowProps) {
  const [dragOver, setDragOver] = useState(false);

  return (
    <div
      className={[
        styles.treeRow,
        isSelected ? styles.treeRowSelected : '',
        dragOver ? styles.treeRowDragOver : '',
      ].join(' ')}
      style={{ paddingLeft: 8 + depth * 14 }}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('application/x-topic-id', topic.id);
        e.dataTransfer.effectAllowed = 'move';
      }}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('application/x-topic-id') || e.dataTransfer.types.includes('application/x-card-id')) {
          e.preventDefault();
          setDragOver(true);
        }
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setDragOver(false);
        const draggedTopicId = e.dataTransfer.getData('application/x-topic-id');
        const draggedCardId = e.dataTransfer.getData('application/x-card-id');
        if (draggedTopicId && draggedTopicId !== topic.id) onDropTopicOnTopic(draggedTopicId, topic.id);
        if (draggedCardId) onDropCardOnTopic(draggedCardId, topic.id);
      }}
    >
      {hasChildren ? (
        <button
          type="button"
          className={`${styles.treeChevronBtn} ${isOpen ? styles.treeChevronOpen : ''}`}
          onClick={(e) => {
            e.stopPropagation();
            onToggle(topic.id);
          }}
          aria-label={isOpen ? 'Collapse' : 'Expand'}
        >
          ▶
        </button>
      ) : (
        <span className={styles.treeChevronPlaceholder} />
      )}
      <button type="button" className={styles.treeName} onClick={() => onSelect(topic.id)} title={topic.name || 'Untitled'}>
        {topic.name || 'Untitled'}
      </button>
      {dueCount > 0 && <span className={styles.treeDueBadge}>{dueCount}</span>}
      <button
        type="button"
        className={styles.menuBtn}
        onClick={(e) => {
          e.stopPropagation();
          onOpenMenu(e, topic.id);
        }}
        aria-label="More actions"
        title="More actions"
      >
        ⋯
      </button>
    </div>
  );
}
