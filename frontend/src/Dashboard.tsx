import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import type { Page } from './types';
import { rootPagesOf, ancestorPageIdsOf, descendantPageIdsOf } from './components/treeHelpers';
import * as pagesApi from './api/pages';
import { useAuth } from './auth/AuthContext';
import SidebarTree from './components/SidebarTree';
import PageEditor from './components/PageEditor';
import styles from './Dashboard.module.css';

interface ContextMenuState {
  x: number;
  y: number;
  pageId: string;
}

const STREAK_DAYS = 5;
const COUNTS_REFRESH_MS = 30000;

/** ids of pages matching the query, plus all of their ancestors (so the tree can stay connected). null = no filter. */
function computeVisibleIds(pages: Page[], query: string): Set<string> | null {
  const q = query.trim().toLowerCase();
  if (!q) return null;
  const byId = new Map(pages.map((p) => [p.id, p]));
  const visible = new Set<string>();
  for (const p of pages) {
    if (!p.title.toLowerCase().includes(q)) continue;
    let cur: Page | undefined = p;
    while (cur) {
      visible.add(cur.id);
      cur = cur.parentId ? byId.get(cur.parentId) : undefined;
    }
  }
  return visible;
}

/** Cards on a page and on every page beneath it — what a session started there draws from. */
function subtreeCardCount(pages: Page[], pageId: string): number {
  const ids = new Set(descendantPageIdsOf(pages, pageId));
  return pages.reduce((sum, p) => (ids.has(p.id) ? sum + p.cardCount : sum), 0);
}

export default function Dashboard() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const { pageId } = useParams();
  const selectedPageId = pageId ?? null;

  const [pages, setPages] = useState<Page[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [moveError, setMoveError] = useState<string | null>(null);

  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [filterText, setFilterText] = useState('');
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);

  // Newly created page: briefly remembered so its title starts in edit mode, like
  // a fresh Notion page. Cleared right after being consumed (see effect below) —
  // clearing doesn't un-edit anything already mounted, it just stops that id from
  // re-triggering edit mode on a later render.
  const [autoEditPageId, setAutoEditPageId] = useState<string | null>(null);

  useEffect(() => {
    if (autoEditPageId) setAutoEditPageId(null);
  }, [autoEditPageId]);

  useEffect(() => {
    pagesApi
      .getPages()
      .then(setPages)
      .catch((err) => setLoadError(err instanceof Error ? err.message : 'Failed to load'))
      .finally(() => setIsLoading(false));
  }, []);

  // Writing a toggle is what creates a flashcard, so the counts only settle once a save lands.
  // They feed sidebar badges and nothing else, while the query behind them aggregates every block
  // in the workspace — far too heavy to run on each pause in typing, so saves are coalesced into
  // one refresh every half minute.
  const countsTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const refreshCounts = useCallback(() => {
    countsTimerRef.current ??= setTimeout(() => {
      countsTimerRef.current = undefined;
      pagesApi
        .getPages()
        .then((fresh) => {
          const byId = new Map(fresh.map((p) => [p.id, p]));
          setPages((prev) =>
            prev.map((p) => {
              const counted = byId.get(p.id);
              return counted ? { ...p, cardCount: counted.cardCount, dueCount: counted.dueCount } : p;
            }),
          );
        })
        .catch(console.error);
    }, COUNTS_REFRESH_MS);
  }, []);

  useEffect(() => () => clearTimeout(countsTimerRef.current), []);

  // A page reached by URL — a bookmark, a refresh, a back button — may sit inside collapsed
  // branches, so reveal it. Only ever expands, never collapses what the user opened by hand.
  useEffect(() => {
    if (!selectedPageId) return;
    const ancestorIds = ancestorPageIdsOf(pages, selectedPageId);
    if (ancestorIds.length === 0) return;
    setExpanded((prev) => {
      if (ancestorIds.every((id) => prev.has(id))) return prev;
      const next = new Set(prev);
      ancestorIds.forEach((id) => next.add(id));
      return next;
    });
  }, [pages, selectedPageId]);

  const openPage = (id: string) => navigate(`/page/${id}`);

  const toggleExpand = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // ---- page CRUD ----

  const addPage = async (parentId: string | null) => {
    const page = await pagesApi.createPage('', parentId);
    setPages((prev) => [...prev, { ...page, cardCount: 0, dueCount: 0 }]);
    if (parentId) setExpanded((prev) => new Set(prev).add(parentId));
    setAutoEditPageId(page.id);
    openPage(page.id);
  };

  const renamePage = async (id: string, title: string) => {
    const updated = await pagesApi.renamePage(id, title);
    setPages((prev) => prev.map((p) => (p.id === id ? { ...p, title: updated.title } : p)));
  };

  const deletePage = async (id: string) => {
    const page = pages.find((p) => p.id === id);
    if (!page) return;
    if (!window.confirm(`Delete "${page.title || 'Untitled'}" and all its subpages?`)) return;

    const ids = new Set(descendantPageIdsOf(pages, id));
    await pagesApi.deletePage(id);

    setPages((prev) => prev.filter((p) => !ids.has(p.id)));
    setExpanded((prev) => {
      const next = new Set(prev);
      ids.forEach((i) => next.delete(i));
      return next;
    });
    // Replace rather than push: the deleted page's URL is not somewhere Back should return to.
    if (selectedPageId && ids.has(selectedPageId)) navigate('/', { replace: true });
  };

  const reparentPage = (id: string, newParentId: string | null) => {
    const previousParentId = pages.find((p) => p.id === id)?.parentId ?? null;

    setMoveError(null);
    setPages((prev) => prev.map((p) => (p.id === id ? { ...p, parentId: newParentId } : p)));

    // The server has the say on whether a move is legal — a cycle through a branch this copy of
    // the tree hasn't seen, or a page someone else deleted — so a refusal has to put it back.
    pagesApi.movePage(id, newParentId).catch((err) => {
      setPages((prev) => prev.map((p) => (p.id === id ? { ...p, parentId: previousParentId } : p)));
      setMoveError(err instanceof Error ? err.message : 'Failed to move');
    });
  };

  const dropPageOnPage = (draggedId: string, targetId: string) => {
    if (draggedId === targetId) return;
    const descendantIds = new Set(descendantPageIdsOf(pages, draggedId));
    if (descendantIds.has(targetId)) return; // can't drop a page onto its own descendant
    reparentPage(draggedId, targetId);
  };

  const dropPageOnRoot = (e: React.DragEvent) => {
    e.preventDefault();
    const draggedId = e.dataTransfer.getData('application/x-page-id');
    if (draggedId) reparentPage(draggedId, null);
  };

  if (isLoading) {
    return <div className={styles.root}>Loading…</div>;
  }

  if (loadError) {
    return (
      <div className={styles.root}>
        <div className={styles.emptyState}>
          <p>Couldn't load your pages: {loadError}</p>
          <button className={styles.pillBtn} onClick={() => window.location.reload()}>
            Retry
          </button>
        </div>
      </div>
    );
  }

  // Every page's due cards, counted once each — the same numbers the sidebar badges show.
  const dueCount = pages.reduce((sum, p) => sum + p.dueCount, 0);
  const roots = rootPagesOf(pages);
  const visibleIds = computeVisibleIds(pages, filterText);
  const selectedPage = selectedPageId ? pages.find((p) => p.id === selectedPageId) ?? null : null;

  return (
    <div className={styles.root}>
      <div className={styles.shell}>
        <div className={styles.topBar}>
          <span className={styles.brand}>🔥 StreakCards</span>
          <button className={styles.menuBtn} onClick={logout} title="Sign out">
            Sign out
          </button>
        </div>

        <div className={styles.layout}>
          <aside className={styles.sidebarPanel}>
            <div className={styles.sidebarHero}>
              <div className={styles.sidebarHeroStreak}>🔥 {STREAK_DAYS} day streak</div>
              <div className={styles.sidebarHeroDue}>{dueCount} due today</div>
              <button className={styles.pillBtn} onClick={() => navigate('/practice')} disabled={dueCount === 0}>
                Start today's session
              </button>
            </div>

            <div className={styles.sidebarHeader}>
              <span className={styles.sidebarTitle}>Pages</span>
              <button
                type="button"
                className={styles.sidebarAddBtn}
                onClick={() => addPage(null)}
                title="New root page"
              >
                + New
              </button>
            </div>

            <input
              className={styles.filterInput}
              type="text"
              placeholder="Filter pages…"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
            />

            {roots.length === 0 ? (
              <p className={styles.emptyNote}>No pages yet — create one to get started!</p>
            ) : visibleIds && visibleIds.size === 0 ? (
              <p className={styles.emptyNote}>No pages match "{filterText}".</p>
            ) : (
              <SidebarTree
                pages={pages}
                roots={roots}
                depth={0}
                expanded={expanded}
                visibleIds={visibleIds}
                selectedId={selectedPageId}
                onToggle={toggleExpand}
                onSelect={openPage}
                onOpenMenu={(e, pageId) => setContextMenu({ x: e.clientX, y: e.clientY, pageId })}
                onDropPageOnPage={dropPageOnPage}
              />
            )}

            {moveError && <p className={styles.saveWarning}>Couldn't move that page: {moveError}</p>}

            <div className={styles.rootDropZone} onDragOver={(e) => e.preventDefault()} onDrop={dropPageOnRoot} />
          </aside>

          <main className={styles.mainContent}>
            {selectedPage ? (
              <PageDetail
                key={selectedPage.id}
                page={selectedPage}
                practiceCardCount={subtreeCardCount(pages, selectedPage.id)}
                onPractice={() => navigate(`/practice/page/${selectedPage.id}`)}
                onRename={renamePage}
                onOpenMenu={(e) => setContextMenu({ x: e.clientX, y: e.clientY, pageId: selectedPage.id })}
                autoEditTitle={selectedPage.id === autoEditPageId}
                onSaved={refreshCounts}
              />
            ) : selectedPageId ? (
              <div className={styles.emptyState}>
                <div className={styles.emptyStateEmoji}>🔍</div>
                <p>That page doesn't exist any more.</p>
                <Link className={styles.backLink} to="/">
                  Back to your pages
                </Link>
              </div>
            ) : (
              <div className={styles.emptyState}>
                <div className={styles.emptyStateEmoji}>👈</div>
                <p>Select a page from the sidebar to get started.</p>
              </div>
            )}
          </main>
        </div>
      </div>

      {contextMenu && (
        <ContextMenu
          state={contextMenu}
          onAddSubpage={() => {
            addPage(contextMenu.pageId);
            setContextMenu(null);
          }}
          onDelete={() => {
            deletePage(contextMenu.pageId);
            setContextMenu(null);
          }}
          onClose={() => setContextMenu(null)}
        />
      )}
    </div>
  );
}

// ---------------- Page detail panel ----------------

interface PageDetailProps {
  page: Page;
  /** Cards a session started here would draw from — this page's subtree, not just this page. */
  practiceCardCount: number;
  onPractice: () => void;
  onRename: (id: string, title: string) => void;
  onOpenMenu: (e: React.MouseEvent) => void;
  autoEditTitle: boolean;
  onSaved: () => void;
}

function PageDetail({ page, practiceCardCount, onPractice, onRename, onOpenMenu, autoEditTitle, onSaved }: PageDetailProps) {
  return (
    <div className={styles.detailCard}>
      <div className={styles.detailHeaderRow}>
        <InlineEditableTitle value={page.title} onChange={(title) => onRename(page.id, title)} autoEdit={autoEditTitle} />
        <button className={styles.pillBtn} onClick={onPractice} disabled={practiceCardCount === 0}>
          Practice this page 🚀
        </button>
        <button className={styles.menuBtn} onClick={onOpenMenu} aria-label="More actions" title="More actions">
          ⋯
        </button>
      </div>
      <PageEditor pageId={page.id} onSaved={onSaved} />
    </div>
  );
}

// ---------------- Inline-editable title (click to rename, Notion-style) ----------------

function InlineEditableTitle({
  value,
  onChange,
  autoEdit,
}: {
  value: string;
  onChange: (v: string) => void;
  autoEdit?: boolean;
}) {
  const [editing, setEditing] = useState(autoEdit ?? false);
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  if (editing) {
    return (
      <input
        className={styles.inlineTitleInput}
        value={draft}
        placeholder="Untitled"
        autoFocus
        onChange={(e) => setDraft(e.target.value)}
        onFocus={(e) => e.target.select()}
        onBlur={() => commit()}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit();
          if (e.key === 'Escape') {
            setDraft(value);
            setEditing(false);
          }
        }}
      />
    );
  }

  function commit() {
    const trimmed = draft.trim();
    if (trimmed !== value) onChange(trimmed);
    setEditing(false);
  }

  return (
    <h2 className={styles.detailTitle} onClick={() => setEditing(true)} title="Click to rename">
      {value || 'Untitled'}
    </h2>
  );
}

// ---------------- "⋯" action menu ----------------

function ContextMenu({
  state,
  onAddSubpage,
  onDelete,
  onClose,
}: {
  state: ContextMenuState;
  onAddSubpage: () => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  useEffect(() => {
    window.addEventListener('click', onClose);
    window.addEventListener('scroll', onClose, true);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('click', onClose);
      window.removeEventListener('scroll', onClose, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return (
    <div className={styles.contextMenu} style={{ top: state.y, left: state.x }} onClick={(e) => e.stopPropagation()}>
      <button className={styles.contextMenuItem} onClick={onAddSubpage}>
        + Add subpage
      </button>
      <button className={`${styles.contextMenuItem} ${styles.contextMenuDanger}`} onClick={onDelete}>
        🗑 Delete
      </button>
    </div>
  );
}
