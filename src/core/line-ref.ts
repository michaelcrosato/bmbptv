// A line the simulation hands on instead of a sentence (decision 0017): its id in the game's line list and the values
// for its blanks. The simulation runs the same on every copy and never makes text; views turn a LineRef into words in
// the player's language (lang's lineText), and co-op guests receive ids, not English. Values are numbers, strings that
// are not words (a typed name, a code), or other LineRefs (a room's name inside a banner).
export interface LineRef {
  readonly id: string;
  readonly values?: Readonly<Record<string, string | number | LineRef>>;
}

export const lineRef = (id: string, values?: LineRef['values']): LineRef => (values ? {id, values} : {id});
export const isLineRef = (v: unknown): v is LineRef =>
  !!v && typeof v === 'object' && typeof (v as {id?: unknown}).id === 'string';
