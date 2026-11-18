// The lang contract (AI Hub Languages v1): every word players read is a line with an id, kept in an area's
// `*.lines.data.ts` table and listed in src/lines.ts. The build writes them all into the page's `game-lines` block; a
// translation step may add a `game-translations` block beside it, and nothing else changes.
// Wiring (app): startLanguage(doc, win, LINE_BLOCK) once at boot, before any screen draws; setControlLabel(fn); then
// fillPage(doc) for the page's own HTML.
// Everyone else: t(id, values) for a line, formatNumber for a bare number, upper() for capitals, wrapText and pieces
// for text that must work in every writing system, textDirection() where text is drawn.
export type * from './lang-types.ts';
export {currentLanguage, formatMoney, formatNumber, hasLine, installLanguage, lineText, setControlLabel, sourceBlock, t,
  textDirection, upper, type LineValues} from './lang-core.ts';
export {blockJson, LINE_ID, lineBlock, pageBlocks} from './lang-block.ts';
export {chooseLanguage, fillPage, startLanguage, type LanguageInfo} from './lang-boot.ts';
export {lineWidth} from './lang-fake.ts';
export {directionOf, languageName, pickLanguage, TEST_LANGUAGES} from './lang-pick.ts';
export {pieces, words, wrapText} from './lang-text.ts';
