// Composition root: the app, the plug-in rooms and every tuning declaration.
import {GameApp} from './app/app-api.ts';
import {LINE_BLOCK} from './lines.ts';
import {ROOM_SIMS} from './rooms/room-sims.ts';
import {ROOM_VIEWS} from './rooms/room-views.ts';

const tuning = ROOM_SIMS.flatMap(r => r.tuning);
new GameApp({doc: document, win: window, rooms: ROOM_SIMS, views: ROOM_VIEWS, tuning, lines: LINE_BLOCK}).start();
