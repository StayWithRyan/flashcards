import { useEffect, useState } from 'react';
import type { Topic, Flashcard, Rating } from './types';
import { isDue } from './dateUtils';
import { rootTopicsOf, cardsForSubtreeOf, descendantTopicIdsOf } from './components/treeHelpers';
import * as topicsApi from './api/topics';
import * as flashcardsApi from './api/flashcards';
import { useAuth } from './auth/AuthContext';
import SidebarTree from './components/SidebarTree';
import CardRow from './components/CardRow';
import CardModal from './components/CardModal';
import Practice from './components/Practice';
import EditorPrototypeHost, { getPrototypeVariant } from './prototypes/editor/EditorPrototypeHost'; // PROTOTYPE
import styles from './Dashboard.module.css';

type View = { screen: 'dashboard' } | { screen: 'practice'; cardIds: string[] };

type CardModalState = { mode: 'create'; topicId: string } | { mode: 'edit'; card: Flashcard } | null;

interface ContextMenuState {
  x: number;
  y: number;
  topicId: string;
}

const STREAK_DAYS = 5;

/** ids of topics matching the query, plus all of their ancestors (so the tree can stay connected). null = no filter. */
function computeVisibleIds(topics: Topic[], query: string): Set<string> | null {
  const q = query.trim().toLowerCase();
  if (!q) return null;
  const byId = new Map(topics.map((t) => [t.id, t]));
  const visible = new Set<string>();
  for (const t of topics) {
    if (!t.name.toLowerCase().includes(q)) continue;
    let cur: Topic | undefined = t;
    while (cur) {
      visible.add(cur.id);
      cur = cur.parentId ? byId.get(cur.parentId) : undefined;
    }
  }
  return visible;
}

export default function Dashboard() {
  const { logout } = useAuth();

  const [topics, setTopics] = useState<Topic[]>([]);
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);
  const [filterText, setFilterText] = useState('');
  const [view, setView] = useState<View>({ screen: 'dashboard' });
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [cardModal, setCardModal] = useState<CardModalState>(null);

  // PROTOTYPE: ?variant=A|B|C|D swaps the topic detail panel for the editor bake-off.
  // Always null in production builds. Remove with src/prototypes/.
  const [prototypeVariant, setPrototypeVariant] = useState<string | null>(getPrototypeVariant);

  // Newly created topic: briefly remembered so its title starts in edit mode, like
  // a fresh Notion page. Cleared right after being consumed (see effect below) —
  // clearing doesn't un-edit anything already mounted, it just stops that id from
  // re-triggering edit mode on a later render.
  const [autoEditTopicId, setAutoEditTopicId] = useState<string | null>(null);

  useEffect(() => {
    if (autoEditTopicId) setAutoEditTopicId(null);
  }, [autoEditTopicId]);

  useEffect(() => {
    Promise.all([topicsApi.getTopics(), flashcardsApi.getFlashcards()])
      .then(([loadedTopics, loadedFlashcards]) => {
        setTopics(loadedTopics);
        setFlashcards(loadedFlashcards);
      })
      .catch((err) => setLoadError(err instanceof Error ? err.message : 'Failed to load'))
      .finally(() => setIsLoading(false));
  }, []);

  const toggleExpand = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // ---- topic CRUD ----

  const addTopic = async (parentId: string | null) => {
    const topic = await topicsApi.createTopic('', parentId);
    setTopics((prev) => [...prev, topic]);
    if (parentId) setExpanded((prev) => new Set(prev).add(parentId));
    setSelectedTopicId(topic.id);
    setAutoEditTopicId(topic.id);
  };

  const renameTopic = async (id: string, name: string) => {
    const updated = await topicsApi.renameTopic(id, name);
    setTopics((prev) => prev.map((t) => (t.id === id ? updated : t)));
  };

  const deleteTopic = async (id: string) => {
    const topic = topics.find((t) => t.id === id);
    if (!topic) return;
    if (!window.confirm(`Delete "${topic.name || 'Untitled'}" and all its subtopics + cards?`)) return;

    const ids = new Set(descendantTopicIdsOf(topics, id));
    await topicsApi.deleteTopic(id);

    setTopics((prev) => prev.filter((t) => !ids.has(t.id)));
    setFlashcards((prev) => prev.filter((f) => !ids.has(f.topicId)));
    setExpanded((prev) => {
      const next = new Set(prev);
      ids.forEach((i) => next.delete(i));
      return next;
    });
    setSelectedTopicId((prev) => (prev && ids.has(prev) ? null : prev));
  };

  const reparentTopic = (id: string, newParentId: string | null) => {
    setTopics((prev) => prev.map((t) => (t.id === id ? { ...t, parentId: newParentId } : t)));
    topicsApi.moveTopic(id, newParentId).catch(console.error);
  };

  const dropTopicOnTopic = (draggedId: string, targetId: string) => {
    if (draggedId === targetId) return;
    const descendantIds = new Set(descendantTopicIdsOf(topics, draggedId));
    if (descendantIds.has(targetId)) return; // can't drop a topic onto its own descendant
    reparentTopic(draggedId, targetId);
  };

  const dropTopicOnRoot = (e: React.DragEvent) => {
    e.preventDefault();
    const draggedId = e.dataTransfer.getData('application/x-topic-id');
    if (draggedId) reparentTopic(draggedId, null);
  };

  // ---- card CRUD ----

  const addCard = async (topicId: string, question: string, answer: string, fullNote: string) => {
    const card = await flashcardsApi.createFlashcard(topicId, question, answer, fullNote);
    setFlashcards((prev) => [...prev, card]);
  };

  const editCard = async (id: string, question: string, answer: string, fullNote: string) => {
    const card = await flashcardsApi.updateFlashcard(id, question, answer, fullNote);
    setFlashcards((prev) => prev.map((f) => (f.id === id ? card : f)));
  };

  const deleteCard = async (id: string) => {
    await flashcardsApi.deleteFlashcard(id);
    setFlashcards((prev) => prev.filter((f) => f.id !== id));
  };

  const moveCardToTopic = (cardId: string, topicId: string) => {
    // Optimistic: move to the end of the target topic's list locally (matching what
    // the server does — append to end), then persist in the background.
    setFlashcards((prev) => {
      const card = prev.find((f) => f.id === cardId);
      if (!card) return prev;
      const without = prev.filter((f) => f.id !== cardId);
      return [...without, { ...card, topicId }];
    });
    flashcardsApi.moveFlashcard(cardId, topicId).catch(console.error);
  };

  /** Reorders `draggedId` to sit just before `targetId` within the flashcards array
   * (both are assumed to be in the same topic's list — order among a topic's own
   * cards follows their relative position in this array). */
  const reorderCardBefore = (draggedId: string, targetId: string) => {
    if (draggedId === targetId) return;
    setFlashcards((prev) => {
      const dragged = prev.find((f) => f.id === draggedId);
      if (!dragged) return prev;
      const without = prev.filter((f) => f.id !== draggedId);
      const targetIndex = without.findIndex((f) => f.id === targetId);
      if (targetIndex === -1) return prev;
      const next = [...without];
      next.splice(targetIndex, 0, dragged);
      return next;
    });
    flashcardsApi.reorderFlashcard(draggedId, targetId).catch(console.error);
  };

  const reorderCardToEnd = (draggedId: string, topicId: string) => {
    setFlashcards((prev) => {
      const dragged = prev.find((f) => f.id === draggedId);
      if (!dragged) return prev;
      const without = prev.filter((f) => f.id !== draggedId);
      let lastIndexOfTopic = -1;
      without.forEach((f, i) => {
        if (f.topicId === topicId) lastIndexOfTopic = i;
      });
      const next = [...without];
      next.splice(lastIndexOfTopic + 1, 0, dragged);
      return next;
    });
    flashcardsApi.reorderFlashcard(draggedId, null).catch(console.error);
  };

  const rateCard = async (cardId: string, rating: Rating) => {
    const card = await flashcardsApi.practiceFlashcard(cardId, rating);
    setFlashcards((prev) => prev.map((f) => (f.id === cardId ? card : f)));
  };

  // ---- session launch ----

  const startDueSession = () => {
    const due = flashcards.filter((f) => isDue(f));
    const sorted = [...due].sort((a, b) => new Date(a.nextReviewAt).getTime() - new Date(b.nextReviewAt).getTime());
    if (sorted.length === 0) return;
    setView({ screen: 'practice', cardIds: sorted.map((c) => c.id) });
  };

  const startTopicSession = (topicId: string) => {
    const cards = cardsForSubtreeOf(topics, flashcards, topicId);
    const sorted = [...cards].sort((a, b) => new Date(a.nextReviewAt).getTime() - new Date(b.nextReviewAt).getTime());
    if (sorted.length === 0) return;
    setView({ screen: 'practice', cardIds: sorted.map((c) => c.id) });
  };

  if (isLoading) {
    return <div className={styles.root}>Loading…</div>;
  }

  if (loadError) {
    return (
      <div className={styles.root}>
        <div className={styles.emptyState}>
          <p>Couldn't load your flashcards: {loadError}</p>
          <button className={styles.pillBtn} onClick={() => window.location.reload()}>
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (view.screen === 'practice') {
    return (
      <div className={styles.root}>
        <div className={styles.container}>
          <Practice
            cardIds={view.cardIds}
            flashcards={flashcards}
            onRate={rateCard}
            onExit={() => setView({ screen: 'dashboard' })}
          />
        </div>
      </div>
    );
  }

  const dueCount = flashcards.filter((f) => isDue(f)).length;
  const roots = rootTopicsOf(topics);
  const visibleIds = computeVisibleIds(topics, filterText);
  const selectedTopic = selectedTopicId ? topics.find((t) => t.id === selectedTopicId) ?? null : null;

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
              <div className={styles.sidebarHeroDue}>
                {dueCount} due today
              </div>
              <button className={styles.pillBtn} onClick={startDueSession} disabled={dueCount === 0}>
                Start today's session
              </button>
            </div>

            <div className={styles.sidebarHeader}>
              <span className={styles.sidebarTitle}>Topics</span>
              <button
                type="button"
                className={styles.sidebarAddBtn}
                onClick={() => addTopic(null)}
                title="New root topic"
              >
                + New
              </button>
            </div>

            <input
              className={styles.filterInput}
              type="text"
              placeholder="Filter topics…"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
            />

            {roots.length === 0 ? (
              <p className={styles.emptyNote}>No topics yet — create one to get started!</p>
            ) : visibleIds && visibleIds.size === 0 ? (
              <p className={styles.emptyNote}>No topics match "{filterText}".</p>
            ) : (
              <SidebarTree
                topics={topics}
                flashcards={flashcards}
                roots={roots}
                depth={0}
                expanded={expanded}
                visibleIds={visibleIds}
                selectedId={selectedTopicId}
                onToggle={toggleExpand}
                onSelect={setSelectedTopicId}
                onOpenMenu={(e, topicId) => setContextMenu({ x: e.clientX, y: e.clientY, topicId })}
                onDropTopicOnTopic={dropTopicOnTopic}
                onDropCardOnTopic={moveCardToTopic}
              />
            )}

            <div className={styles.rootDropZone} onDragOver={(e) => e.preventDefault()} onDrop={dropTopicOnRoot} />
          </aside>

          <main className={styles.mainContent}>
            {selectedTopic && prototypeVariant ? (
              <EditorPrototypeHost
                title={selectedTopic.name}
                variant={prototypeVariant}
                onChange={setPrototypeVariant}
                onExit={() => setPrototypeVariant(null)}
              />
            ) : selectedTopic ? (
              <TopicDetail
                key={selectedTopic.id}
                topic={selectedTopic}
                flashcards={flashcards}
                onPractice={startTopicSession}
                onRename={renameTopic}
                onOpenMenu={(e) => setContextMenu({ x: e.clientX, y: e.clientY, topicId: selectedTopic.id })}
                onAddCard={(topicId) => setCardModal({ mode: 'create', topicId })}
                onOpenCard={(card) => setCardModal({ mode: 'edit', card })}
                onReorderCardBefore={reorderCardBefore}
                onReorderCardToEnd={reorderCardToEnd}
                autoEditTitle={selectedTopic.id === autoEditTopicId}
              />
            ) : (
              <div className={styles.emptyState}>
                <div className={styles.emptyStateEmoji}>👈</div>
                <p>Select a topic from the sidebar to get started.</p>
              </div>
            )}
          </main>
        </div>
      </div>

      {contextMenu && (
        <ContextMenu
          state={contextMenu}
          onAddSubtopic={() => {
            addTopic(contextMenu.topicId);
            setContextMenu(null);
          }}
          onAddCard={() => {
            setCardModal({ mode: 'create', topicId: contextMenu.topicId });
            setContextMenu(null);
          }}
          onDelete={() => {
            deleteTopic(contextMenu.topicId);
            setContextMenu(null);
          }}
          onClose={() => setContextMenu(null)}
        />
      )}

      {cardModal && (
        <CardModal
          card={cardModal.mode === 'edit' ? cardModal.card : undefined}
          onClose={() => setCardModal(null)}
          onSave={(question, answer, fullNote) => {
            if (cardModal.mode === 'create') addCard(cardModal.topicId, question, answer, fullNote);
            else editCard(cardModal.card.id, question, answer, fullNote);
            setCardModal(null);
          }}
          onDelete={
            cardModal.mode === 'edit'
              ? () => {
                  deleteCard(cardModal.card.id);
                  setCardModal(null);
                }
              : undefined
          }
        />
      )}
    </div>
  );
}

// ---------------- Topic detail panel ----------------

interface TopicDetailProps {
  topic: Topic;
  flashcards: Flashcard[];
  onPractice: (topicId: string) => void;
  onRename: (id: string, name: string) => void;
  onOpenMenu: (e: React.MouseEvent) => void;
  onAddCard: (topicId: string) => void;
  onOpenCard: (card: Flashcard) => void;
  onReorderCardBefore: (draggedId: string, targetId: string) => void;
  onReorderCardToEnd: (draggedId: string, topicId: string) => void;
  autoEditTitle: boolean;
}

function TopicDetail({
  topic,
  flashcards,
  onPractice,
  onRename,
  onOpenMenu,
  onAddCard,
  onOpenCard,
  onReorderCardBefore,
  onReorderCardToEnd,
  autoEditTitle,
}: TopicDetailProps) {
  const ownCards = flashcards.filter((f) => f.topicId === topic.id);

  return (
    <div className={styles.detailCard}>
      <div className={styles.detailHeaderRow}>
        <InlineEditableTitle value={topic.name} onChange={(name) => onRename(topic.id, name)} autoEdit={autoEditTitle} />
        <button className={styles.pillBtn} onClick={() => onPractice(topic.id)}>
          Practice this topic 🚀
        </button>
        <button className={styles.menuBtn} onClick={onOpenMenu} aria-label="More actions" title="More actions">
          ⋯
        </button>
      </div>

      <div className={styles.cardList}>
        {ownCards.map((card) => (
          <CardRow key={card.id} card={card} onOpen={onOpenCard} onDropCardBefore={onReorderCardBefore} />
        ))}
        <div
          className={styles.addCardRow}
          onClick={() => onAddCard(topic.id)}
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes('application/x-card-id')) e.preventDefault();
          }}
          onDrop={(e) => {
            e.preventDefault();
            const draggedId = e.dataTransfer.getData('application/x-card-id');
            if (draggedId) onReorderCardToEnd(draggedId, topic.id);
          }}
        >
          + Add card
        </div>
      </div>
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
  onAddSubtopic,
  onAddCard,
  onDelete,
  onClose,
}: {
  state: ContextMenuState;
  onAddSubtopic: () => void;
  onAddCard: () => void;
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
      <button className={styles.contextMenuItem} onClick={onAddSubtopic}>
        + Add subtopic
      </button>
      <button className={styles.contextMenuItem} onClick={onAddCard}>
        + Add card
      </button>
      <button className={`${styles.contextMenuItem} ${styles.contextMenuDanger}`} onClick={onDelete}>
        🗑 Delete
      </button>
    </div>
  );
}
