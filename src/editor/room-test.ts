// A room test from the editor: starts the run, keeps the spawn log and drives the test bar (pause, frame stepping,
// edit, restart, end). The results screen (ui) handles the end of a test; a restart from there or from the pause
// menu keeps the test going here.
import {DOOR_SPOTS, type World} from '../sim/sim-api.ts';
import {EDITOR_LIMITS} from './model/editor-tables.data.ts';
import {editorRunConfig} from './editor-test-run.ts';
import type {EditorLastTest, EditorSpawnLogRow} from './model/editor-session.ts';
import type {EditorRoom} from './model/room-shape.ts';
import type {EditorHost} from './editor-api.ts';
import {EditorTestBar} from './view/test-bar.ts';

interface Running {
  room: EditorRoom; watch: boolean; world: World | null; log: EditorSpawnLogRow[]; total: number; lastId: number;
  placed: number;            // starting enemies logged so far
}
export interface EditorTestOwner { open(status: string): void; setLast(last: EditorLastTest): void }

const PLACED_TICKS = 10, SECOND_STEPS = 240;

function nearestDoor(x: number, y: number): number {
  let side = 0, best = Infinity;
  DOOR_SPOTS.forEach((d, i) => {
    const dist = Math.hypot(d.sx - x, d.sy - y);
    if (dist < best) { best = dist; side = i; }
  });
  return side;
}

export class EditorRoomTest {
  private run: Running | null = null;
  private bar: EditorTestBar | null = null;
  private readonly host: EditorHost;
  private readonly owner: EditorTestOwner;

  constructor(host: EditorHost, owner: EditorTestOwner) {
    this.host = host;
    this.owner = owner;
  }

  active(): boolean { return !!this.run; }

  start(room: EditorRoom, watch: boolean, paused: boolean): void {
    this.snapshot();
    const run: Running = {room, watch, world: null, log: [], total: 0, lastId: -1, placed: 0};
    this.run = run;
    this.host.startRun(editorRunConfig(room, watch));
    run.world = this.host.world();
    if (paused) { this.host.advance(1); this.host.setMode('paused'); }
    if (run.world) this.logSpawns(run, run.world);
    this.showBar();
    if (paused) this.bar?.focusPause(); else this.host.focusGame();
  }

  restart(): void {
    const r = this.run;
    if (r) this.start(r.room, r.watch, false);
  }

  // The running test's spawn log becomes "last test" in the editor preview.
  snapshot(): void {
    const r = this.run;
    if (r) this.owner.setLast({name: r.room.name, total: r.total, log: [...r.log]});
  }

  // End the test and go back to the editor over the title screen.
  returnToEditor(): void {
    this.finish();
    this.host.toTitle();
    this.owner.open('Returned to your draft. Change the setup and play it again.');
  }

  private finish(): void {
    this.snapshot();
    this.run = null;
    this.bar?.show(null);
  }

  // Once per frame, from the app: the spawn log, and the bar (shown only while the test is on screen).
  frame(): void {
    const r = this.run;
    if (!r) return;
    const w = this.host.world();
    if (w !== r.world) {
      // The same test started again (RESTART ROOM TEST, or Restart on the pause menu): a fresh log.
      if (w && r.world && w.config.kind === 'editor' && w.config.editorRoom === r.world.config.editorRoom) {
        this.snapshot();
        Object.assign(r, {world: w, log: [], total: 0, lastId: -1, placed: 0});
      } else { this.finish(); return; }            // another run started (new game, title, Dev Mode)
    }
    // The run stopped being a room test (Dev Mode took it over): the test is over.
    if (!w || w.config.kind !== 'editor') { this.finish(); return; }
    this.logSpawns(r, w);
    this.showBar();
  }

  // Show or hide the bar now (the editor opened or closed over the test).
  sync(): void { this.showBar(); }

  // Back from the editor to the test: the game, or the bar's Resume button when the test is paused.
  backToTest(): void {
    if (!this.run) return;
    this.showBar();
    if (this.host.mode() === 'paused') this.bar?.focusPause(); else this.host.focusGame();
  }

  pause(): void {
    if (this.host.mode() !== 'play') return;
    this.host.setMode('paused');
    this.showBar();
    this.bar?.focusPause();
  }

  resume(): void {
    this.host.resume();
    this.showBar();
    this.host.focusGame();
  }

  // Step a paused test: one frame, or until one second of game time has passed (hit-stop freezes make that more
  // than 60 frames).
  step(second: boolean): void {
    const r = this.run, start = this.host.world();
    if (!r || !start || this.host.mode() !== 'paused') return;
    const t0 = start.t;
    for (let i = 0; i < (second ? SECOND_STEPS : 1); i++) {
      this.host.advance(1);
      const w = this.host.world();
      if (!w || w !== r.world || this.host.mode() !== 'paused') break;
      if (second && w.t - t0 >= 1 - 1e-9) break;
    }
    const w = this.host.world();
    if (w && w === r.world) this.logSpawns(r, w);
    this.showBar();
  }

  private showBar(): void {
    const r = this.run, w = this.host.world();
    if (!this.bar) {
      const doc = this.host.doc;
      this.bar = new EditorTestBar(doc, doc.getElementById('stage') ?? doc.body, {
        pause: () => this.pause(), resume: () => this.resume(), frame: () => this.step(false),
        second: () => this.step(true), edit: () => this.owner.open(''), restart: () => this.restart(),
        end: () => this.returnToEditor(),
      });
    }
    // Hidden under any screen (pause menu, results, the editor, a confirm): the bar is not part of those dialogs.
    const mode = this.host.mode();
    if (!r || !w || w !== r.world || (mode !== 'play' && mode !== 'paused') || this.host.ui.top() !== null) {
      this.bar.show(null);
      return;
    }
    const queued = (w.encounter?.queue ?? []).reduce((n, b) => n + b.left, 0);
    this.bar.show({mode, watch: r.watch, time: w.t, spawned: r.total, queued,
      active: w.enemies.filter(e => !e.dead && !e.claimable).length});
  }

  // New enemies since the last frame, in spawn order. Starting enemies appear first, in layout order, with no fade-in
  // (door arrivals fade in for over half a second), so they are logged at their exact layout spot.
  private logSpawns(r: Running, w: World): void {
    const fresh = w.enemies.filter(e => e.id > r.lastId).sort((a, b) => a.id - b.id);
    for (const e of fresh) {
      r.lastId = e.id;
      r.total++;
      const spot = w.tick <= PLACED_TICKS && e.spawn <= 0 ? r.room.initialEnemies[r.placed] : undefined;
      if (spot) {
        r.placed++;
        r.log.push({time: w.t, type: e.type, side: null, x: spot.x, y: spot.y});
      } else r.log.push({time: w.t, type: e.type, side: nearestDoor(e.x, e.y), x: e.x, y: e.y});
      if (r.log.length > EDITOR_LIMITS.log) r.log.shift();
    }
  }
}
