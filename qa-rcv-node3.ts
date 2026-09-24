import {PIXEL_FONT} from './src/content/content-api.ts';
import {TRAIN_TEXT} from './src/rooms/train/train.data.ts';
import {DRIFT_TEXT} from './src/rooms/drift/drift.data.ts';
import {POWDER_TEXT} from './src/rooms/powder/powder.data.ts';
import {PAINT_TEXT, INK_WEAPONS} from './src/rooms/paint/paint.data.ts';
import {LOSTFOUND_ENTRY} from './src/rooms/haunted/haunted.data.ts';
const texts = [TRAIN_TEXT.bag, TRAIN_TEXT.bond, DRIFT_TEXT.wreck, DRIFT_TEXT.delivered, POWDER_TEXT.chain, POWDER_TEXT.magazine,
  PAINT_TEXT.mural, PAINT_TEXT.revealed, PAINT_TEXT.claimed, ...Object.values(INK_WEAPONS).map((w: any) => w.name), LOSTFOUND_ENTRY.short];
for (const t of texts) { const bad = [...String(t)].filter(c => c !== ' ' && !PIXEL_FONT[c]); if (bad.length) console.log('BAD', JSON.stringify(t), bad); }
console.log('checked', texts.length);
