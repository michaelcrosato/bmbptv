import {POWDER_ROOM} from './src/rooms/powder/powder-room.ts';
import {HAUNTED_ROOM} from './src/rooms/haunted/haunted-room.ts';
import {PAINT_ROOM} from './src/rooms/paint/paint-room.ts';
import {DRIFT_ROOM} from './src/rooms/drift/drift-room.ts';
import {TRAIN_ROOM} from './src/rooms/train/train-room.ts';
for (const r of [POWDER_ROOM, HAUNTED_ROOM, PAINT_ROOM, DRIFT_ROOM, TRAIN_ROOM]) console.log(r.id, r.secretRoom, r.devActions.map(a => a.id + '=' + a.label).join(' | '));
