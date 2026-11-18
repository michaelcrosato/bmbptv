// Every line players read, area by area (AI Hub Languages v1): the build writes them into the page's `game-lines`
// block (tools/one-file.mjs), the app reads them back at boot, and the tests install them in English
// (tools/test-setup.ts). Add an area's table here when its words move into a `*.lines.data.ts` file. Git merges this
// file with its union strategy, so parallel additions don't conflict.
import {SESSION_LINES} from './app/links/session.lines.data.ts';
import {PRIZE_LINES} from './content/prizes.lines.data.ts';
import {TRANSLATOR} from './content/translator.lines.data.ts';
import {CONTROL_LINES} from './input/controls.lines.data.ts';
import {lineBlock, type LineBlock, type LineTable} from './lang/lang-api.ts';
import {RECORDS_LINES} from './records/records.lines.data.ts';
import {SETTINGS_LINES} from './ui/screens/settings/settings.lines.data.ts';

export const LINE_TABLES: readonly LineTable[] = [
  CONTROL_LINES,
  PRIZE_LINES,
  RECORDS_LINES,
  SESSION_LINES,
  SETTINGS_LINES,
];

export const LINE_BLOCK: LineBlock = lineBlock(LINE_TABLES, TRANSLATOR.names, TRANSLATOR.brief);
