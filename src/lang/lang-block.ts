// The `game-lines` block from every area's line table (src/lines.ts lists them), and the blocks read back from the
// page. Ids match ^[a-z0-9_]+(\.[a-z0-9_]+)*$ and are kept once published, because translations are filed under them.
import type {LineBlock, LineTable, Translations} from './lang-types.ts';

export const LINE_ID = /^[a-z0-9_]+(\.[a-z0-9_]+)*$/;

// Merges the tables; a bad or repeated id is an error (the gate's lines check names it).
export function lineBlock(tables: readonly LineTable[], names: readonly string[], brief: string): LineBlock {
  const block: LineBlock = {version: 1, language: 'en', lines: {}, notes: {}, max: {}, names, brief};
  for (const table of tables) {
    for (const [id, line] of Object.entries(table.lines)) {
      if (!LINE_ID.test(id)) throw new Error(`lines: bad id "${id}"`);
      if (id in block.lines) throw new Error(`lines: "${id}" is in two tables`);
      block.lines[id] = line;
    }
    Object.assign(block.notes, table.notes ?? {});
    Object.assign(block.max, table.max ?? {});
  }
  return block;
}

// The block as the page carries it: JSON with `<` written as <, so a line can never end the script early.
export const blockJson = (data: unknown): string => JSON.stringify(data, null, 1).replace(/</g, '\\u003c');

function readJson(doc: Document, id: string): unknown {
  try { return JSON.parse(doc.getElementById(id)?.textContent ?? 'null'); } catch { return null; }
}

// The page's own blocks: its game-lines (else the built-in one) and its translations, which may be missing or broken.
export function pageBlocks(doc: Document, builtIn: LineBlock): {source: LineBlock; translations: Translations} {
  const lines = readJson(doc, 'game-lines') as LineBlock | null;
  const source = lines && typeof lines === 'object' && lines.lines && typeof lines.lines === 'object' &&
    typeof lines.language === 'string' ? {...builtIn, ...lines} : builtIn;
  const raw = readJson(doc, 'game-translations');
  const translations = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as Translations : {};
  return {source, translations};
}
