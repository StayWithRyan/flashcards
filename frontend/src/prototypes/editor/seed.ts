// PROTOTYPE. Shared seed so all four variants start from an identical document —
// the only thing that should differ between variants is the editor, not the content.

export interface SeedBlock {
  kind: 'paragraph' | 'bullet' | 'toggle';
  text: string;
  /** Toggle body, one paragraph per entry. Ignored for other kinds. */
  body?: string[];
}

export const SEED_TITLE = 'Spaced repetition';

export const SEED: SeedBlock[] = [
  {
    kind: 'paragraph',
    text: 'Notes about how review scheduling actually works. Toggles on this page are flashcards.',
  },
  {
    kind: 'toggle',
    text: 'What does the ease factor control?',
    body: [
      'How fast the interval grows once a card is being answered correctly.',
      'It drifts down on Hard and Again, up on Good, and is clamped to 1.3–3.0.',
    ],
  },
  { kind: 'paragraph', text: 'The three ratings and what each one does to the schedule:' },
  { kind: 'bullet', text: 'Again — reset the streak, review again tomorrow.' },
  { kind: 'bullet', text: 'Hard — keep the streak, grow the interval only slightly.' },
  { kind: 'bullet', text: 'Good — advance the streak, grow the interval by the ease factor.' },
  {
    kind: 'toggle',
    text: 'Why is the first interval fixed instead of computed?',
    body: ['A brand new card has no history to compute from, so the first few steps are a fixed ladder: 1 day, 3 days, 7 days.'],
  },
  { kind: 'paragraph', text: 'Type below. Try “- ” and “> ” at the start of an empty line.' },
];

export function newBlockId(): string {
  return crypto.randomUUID();
}

/** What Projection would extract from a document and write to the Flashcard table. */
export interface ExtractedToggle {
  id: string;
  question: string;
  answer: string;
}
