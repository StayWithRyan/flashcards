# PROTOTYPE — page editor bake-off

> Four variants of the page editor — Tiptap, Lexical, BlockNote, hand-rolled `contentEditable` —
> switchable via `?variant=`, mounted in the existing Dashboard main panel.

**Question being answered:** which block editor feels smoothest to type in, given that we need a
toggle block with a separately-editable summary and body, and a stable id on each toggle that
survives editing its text.

**Throwaway.** None of this is production code — no tests, no error handling, no persistence.
The winner gets rewritten properly when it's folded into the real editor.

## How to run

Start the app the usual way (`npm run dev` in `frontend/`, backend on :5295), sign in, select a
topic, then append a variant to the URL:

| URL | Variant |
| --- | --- |
| `?variant=A` | Tiptap / ProseMirror |
| `?variant=B` | Lexical |
| `?variant=C` | BlockNote |
| `?variant=D` | Hand-rolled `contentEditable` |

The floating bar at the bottom cycles variants (`←` / `→` also work, except while typing).
Without `?variant=`, the Dashboard behaves exactly as it does today.

## What to pay attention to

All four start from the identical seed document and expose the identical readout panel, so the
only thing that differs is the editor itself. Try, in each:

1. **Enter at the end of a line** — do you get a sensible new block?
2. **Backspace at the start of a block** — does it merge into the previous one, or eat the block?
3. **`- ` at the start of a line** — converts to a bullet?
4. **`> ` at the start of a line** — converts to a toggle?
5. **Enter inside a toggle summary** — where does the caret land?
6. **Tab / Shift+Tab** — does nesting work?
7. **Ctrl+Z** — does undo restore what you expect, in one step or twenty?
8. **Select a toggle, copy, paste it** — watch the readout: the pasted copy must get a *new* id,
   and the original must keep its own.
9. **Reword a toggle's summary** — watch the readout: the id must *not* change.

Point 8 and 9 are the ones that matter for the design. If an editor makes those awkward, it costs
us in Projection later.

## Readout panel

Under each editor is a live list of every toggle found in the document: its id, its summary
(Question) and its body (Answer). That is exactly what Projection would write to the Flashcard
table. Watch it while you type.
