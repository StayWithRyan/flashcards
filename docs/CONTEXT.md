# Flashcards

The shared language of a note-taking app where the notes *are* the flashcards: you write pages
in a block editor, and every collapsible toggle you write becomes a card to be practiced.

## Language

### Content

**Page**:
A node in the **Page Tree**, holding a title and a **Block Tree**. Not itself a **Block** — a Page
owns blocks, it is not one of them.
_Avoid_: Topic, Note, Folder, Deck

**Page Tree**:
The hierarchy formed by pages pointing at a parent page. A page with no parent is a root page.
A Page's place in this tree is held by its own parent reference, never by a **Block**.
_Avoid_: topic tree, folder structure, outline

**Block**:
One structural unit of a **Page**, stored as its own row: a paragraph, a bullet, a **Toggle**, a
**Page Link**. Holds its own inline text and attributes, an ordinal, and a reference to its parent
— which is either another Block or the Page itself.
_Avoid_: node, element, chunk, line

**Block Tree**:
The nesting of **Blocks** within one **Page**, formed by blocks pointing at a parent block.
_Avoid_: page content, body, outline

**Block Id**:
A **Block**'s identity, and the primary key of its row. Travels in the **Document** as a node
attribute so the server can match incoming nodes to existing rows. Survives edits to the block's
text, and survives being cut from one **Page** and pasted into another.
_Avoid_: node id, card key, anchor

**Ordinal**:
A **Block**'s position among its siblings. Reassigned wholesale on every save rather than patched,
because the server always receives the whole **Document**.
_Avoid_: sort order, index, position, rank

**Document**:
The editor's JSON for one **Page** — assembled from **Blocks** when a page is opened, and taken
apart into Blocks when it is saved. A wire format and an editing representation only: it is never
stored, and the **Blocks** are the source of truth.
_Avoid_: page document, content blob, body, payload

**Toggle**:
A **Block** with a summary line and children. Every Toggle, at any nesting depth, is a
**Flashcard** — except one whose summary has never been filled in, which is treated as still being
written and has no **Flashcard State** until it has a **Question**. A blank body is fine: that is a
half-written card, not an unwritten one. Clearing the summary of a Toggle that already had one does
not unmake the card: the **Flashcard State** stays where it is, the way it stays when the Toggle
itself is cut.
_Avoid_: collapsible, details, accordion, dropdown

**Page Link**:
A **Block** that points at another **Page**, rendered inline as a child-page row. A reference only
— the **Page Tree** is held by the Page's own parent reference, so a Page Link can never disagree
with the tree, and removing one does not move or delete a Page.
_Avoid_: child page block, embed, mention, backlink

**Block Sync**:
The save-time operation that takes an incoming **Document** apart, compares it against the
**Page**'s stored **Blocks**, and writes only what differs — inserting new **Block Ids**, updating
changed blocks, reassigning **Ordinals**, and deleting blocks no longer present.
_Avoid_: projection, reconciliation, diffing, indexing

### Practice

**Flashcard**:
A **Toggle** seen from the scheduler's side. Not a copy and not a separate row: the Toggle Block
itself, paired with its **Flashcard State**.
_Avoid_: card (acceptable informally), scorecard, item

**Flashcard State**:
The scheduling for one **Flashcard** — when it is next due, and the numbers behind that — keyed by
its **Toggle**'s **Block Id**. Holds no content. Outlives the Block it belongs to, so that a Toggle
cut from one **Page** and pasted into another comes back on its old schedule. Nothing typed in the
editor destroys one — not cutting the **Toggle**, not clearing its **Question** — because a
schedule takes months to earn and a moment to lose by accident.
_Avoid_: card row, progress, SRS record

**Question**:
A **Toggle**'s own summary line — what you see before flipping.
_Avoid_: front, prompt, title

**Answer**:
A **Toggle**'s descendant **Blocks** — what you see after flipping. Read from those blocks at
practice time, never copied onto the **Flashcard State**. Nested Toggles render collapsed, showing
only their own Question.
_Avoid_: back, hint, reveal

**Practice**:
Working through a set of **Flashcards** one at a time, revealing each **Answer** and giving a
**Rating**.
_Avoid_: study, review session, quiz, drill

**Rating**:
The user's self-assessment after revealing an **Answer**: `Again`, `Hard`, or `Good`. Feeds the
scheduling calculation.
_Avoid_: score, grade, difficulty

**Due**:
The state of a **Flashcard** whose next review time has passed. Practice draws from due cards.
_Avoid_: pending, ready, expired

### Access

**Workspace**:
The single shared set of **Pages** and **Blocks**. There is no per-user ownership — every
allow-listed signed-in user sees the same workspace.
_Avoid_: account, tenant, library

## Flagged ambiguities

**"Toggle" vs "Flashcard"** — the same row seen from two sides. A **Toggle** is the editor's view of
it (a Block you type into); a **Flashcard** is the scheduler's view of it (that same Block, plus its
**Flashcard State**). Neither term substitutes for the other: you edit a Toggle, you practice a
Flashcard. What they no longer are is two copies of the same text.

**"Document"** — always the transient editor JSON, never storage. If a sentence would still be true
of something saved in a column, the word wanted is **Block**.

**"Scorecard"** — used informally to mean practicing. Not a concept in this domain; say **Practice**.

**"Full note"** — a retired concept. Cards once carried a third, longer text field revealed on
demand. The **Page** itself now plays that role, so a **Flashcard** has only a **Question** and an
**Answer**.

**"Page" vs "Topic"** — `Topic` was the old entity: a tree node with a name and a flat list of cards.
It has no successor concept; a **Page** is a Topic that also has a body, and the term `Topic` is
retired everywhere including the schema.

**"Projection"** — a retired concept. **Flashcards** were once rows holding a copy of a Toggle's text,
reconciled against the document on save. Nothing is copied any more; the Toggle Block *is* the card.
The save-time operation that remains is **Block Sync**, and it syncs blocks, not cards.

## Example dialogue

> **Dev**: When I hit save, what actually gets written?
>
> **Domain expert**: Block Sync runs. The editor hands the server the whole Document, the server
> takes it apart into Blocks, and lines those up against the rows already stored for that Page.
>
> **Dev**: Every block gets rewritten on every keystroke?
>
> **Domain expert**: Only what differs. It compares first and writes the handful of rows that
> actually changed. What does get rewritten wholesale is the Ordinals — cheaper to renumber the
> siblings than to work out where something moved to.
>
> **Dev**: Where does a card's Answer live?
>
> **Domain expert**: In the Toggle's children. It isn't stored anywhere else — that's the point.
> When you practice, the server walks down from each Toggle and sends its subtree. Ask the old
> question "can the card's text go stale" and there's no longer anywhere for it to go stale.
>
> **Dev**: So what's in a Flashcard State, then?
>
> **Domain expert**: When it's next due and the numbers behind that. No text at all.
>
> **Dev**: I've got a Toggle inside another Toggle's body. One card or two?
>
> **Domain expert**: Two. Every Toggle is a Flashcard, however deep it sits. When you practice the
> outer one, the inner one shows up collapsed inside the Answer — you see its Question, not its
> Answer. Then it comes round again later as its own card.
>
> **Dev**: And if I cut a Toggle out of one page and paste it into another? That's a delete and then
> an insert, as far as the server can tell.
>
> **Domain expert**: It is, and the Block Id is the thread that survives it. The Block row goes when
> the first page saves and comes back when the second one does. The Flashcard State never went
> anywhere — it isn't deleted with the Block, it just sits there matching nothing until its Block
> Id turns up again. You moved a note somewhere better; you didn't ask to forget it.
>
> **Dev**: What puts a Page in the sidebar — the Page Link block I typed, or the Page itself?
>
> **Domain expert**: The Page itself. The Page Link is a pointer you can put in a body, and you can
> have none or several. Move the Page somewhere else in the tree and the old link still opens it,
> the way a link should. If the block owned the parentage, building the sidebar would mean reading
> every page's blocks first.
