// Test composition root: the same game, plus the test API on window.__bmbp (testing/).
import {GameApp} from './app/app-api.ts';
import {LINE_BLOCK} from './lines.ts';
import {ROOM_SIMS} from './rooms/room-sims.ts';
import {ROOM_VIEWS} from './rooms/room-views.ts';
import {installTestApi} from './testing/testing-api.ts';

const tuning = ROOM_SIMS.flatMap(r => r.tuning);
const app = new GameApp({doc: document, win: window, rooms: ROOM_SIMS, views: ROOM_VIEWS, tuning, lines: LINE_BLOCK,
  seed: () => 12345});
installTestApi(app, window);
app.start();
