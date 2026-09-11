import { useState } from 'react';
import type { Page } from '../types';
import { childPagesOf } from './treeHelpers';
import styles from '../Dashboard.module.css';

interface SidebarTreeProps {
  pages: Page[];
  roots: Page[];
  depth: number;
  expanded: Set<string>;
  /** null = no filter active, show everything. Otherwise: ids that must remain visible (matches + their ancestors). */
  visibleIds: Set<string> | null;
  selectedId: string | null;
  onToggle: (id: string) => void;
  onSelect: (id: string) => void;
  onOpenMenu: (e: React.MouseEvent, pageId: string) => void;
  onDropPageOnPage: (draggedPageId: string, targetPageId: string) => void;
}

export default function SidebarTree(props: SidebarTreeProps) {
  const { pages, roots, depth, expanded, visibleIds, selectedId, onToggle } = props;
  const visibleRoots = visibleIds ? roots.filter((p) => visibleIds.has(p.id)) : roots;
  if (visibleRoots.length === 0) return null;

  return (
    <div className={styles.treeList}>
      {visibleRoots.map((page) => {
        const children = childPagesOf(pages, page.id);
        const hasChildren = children.length > 0;
        // While filtering, force-expand every visible branch so matches are never hidden behind a collapsed ancestor.
        const isOpen = visibleIds ? true : expanded.has(page.id);

        return (
          <div key={page.id}>
            <TreeRow
              page={page}
              depth={depth}
              hasChildren={hasChildren}
              isOpen={isOpen}
              isSelected={selectedId === page.id}
              onToggle={onToggle}
              onSelect={props.onSelect}
              onOpenMenu={props.onOpenMenu}
              onDropPageOnPage={props.onDropPageOnPage}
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
  page: Page;
  depth: number;
  hasChildren: boolean;
  isOpen: boolean;
  isSelected: boolean;
  onToggle: (id: string) => void;
  onSelect: (id: string) => void;
  onOpenMenu: (e: React.MouseEvent, pageId: string) => void;
  onDropPageOnPage: (draggedPageId: string, targetPageId: string) => void;
}

function TreeRow({
  page,
  depth,
  hasChildren,
  isOpen,
  isSelected,
  onToggle,
  onSelect,
  onOpenMenu,
  onDropPageOnPage,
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
        e.dataTransfer.setData('application/x-page-id', page.id);
        e.dataTransfer.effectAllowed = 'move';
      }}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('application/x-page-id')) {
          e.preventDefault();
          setDragOver(true);
        }
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setDragOver(false);
        const draggedPageId = e.dataTransfer.getData('application/x-page-id');
        if (draggedPageId && draggedPageId !== page.id) onDropPageOnPage(draggedPageId, page.id);
      }}
    >
      {hasChildren ? (
        <button
          type="button"
          className={`${styles.treeChevronBtn} ${isOpen ? styles.treeChevronOpen : ''}`}
          onClick={(e) => {
            e.stopPropagation();
            onToggle(page.id);
          }}
          aria-label={isOpen ? 'Collapse' : 'Expand'}
        >
          ▶
        </button>
      ) : (
        <span className={styles.treeChevronPlaceholder} />
      )}
      <button type="button" className={styles.treeName} onClick={() => onSelect(page.id)} title={page.title || 'Untitled'}>
        {page.title || 'Untitled'}
      </button>
      {page.dueCount > 0 && (
        <span className={styles.treeDueCount} title={`${page.dueCount} due`}>
          {page.dueCount}
        </span>
      )}
      {page.cardCount > 0 && (
        <span className={styles.treeCardCount} title={`${page.cardCount} card${page.cardCount === 1 ? '' : 's'}`}>
          {page.cardCount}
        </span>
      )}
      <button
        type="button"
        className={styles.menuBtn}
        onClick={(e) => {
          e.stopPropagation();
          onOpenMenu(e, page.id);
        }}
        aria-label="More actions"
        title="More actions"
      >
        ⋯
      </button>
    </div>
  );
}
