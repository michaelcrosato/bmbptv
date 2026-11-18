// The shapes of AI Hub Languages v1 (52in1's lib/hub/languages.md): the line list the game is written in, and the
// translations a later step adds beside it in the page.

export type PluralForm = 'zero' | 'one' | 'two' | 'few' | 'many' | 'other';
// A line: plain text with {blanks}, or plural forms picked by {count}.
export type LineValue = string | Readonly<Partial<Record<PluralForm, string>>>;
export type Lines = Readonly<Record<string, LineValue>>;

// One area's lines, as its `*.lines.data.ts` file holds them: ids written out in full.
export interface LineTable {
  readonly lines: Lines;
  readonly notes?: Readonly<Record<string, string>>;   // who speaks, to whom, where it shows
  readonly max?: Readonly<Record<string, number>>;     // width for a tight label (CJK counts two)
}

// The `game-lines` block, written into the page by the build.
export interface LineBlock {
  version: 1;
  language: string;
  lines: Record<string, LineValue>;
  notes: Record<string, string>;
  max: Record<string, number>;
  names: readonly string[];
  brief: string;
}

// The `game-translations` block a translation step may add: one entry per language code.
export interface Translation { by?: string; names?: Record<string, string>; lines?: Record<string, unknown> }
export type Translations = Record<string, Translation>;

// What the game asked for its language, in the order the spec reads them.
export interface LanguageAsk {
  url: string | null;       // ?lang= in the page's address
  saved: string | null;     // the player's choice from the Language menu
  browser: readonly string[];
}
