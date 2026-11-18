// What the screens can ask the app to do: start runs, pause, settings, simulation commands (a gift, a class, ready on
// a rule card), and presses from the UI's touch buttons (perk, room action and room keys, EXIT), which join the local
// player's next input frame exactly like the keys they stand for.
import type {InputFrame} from '../../core/core-api.ts';
import {cameraChoiceKey} from '../../persistence/persistence-api.ts';
import {practiceConfig, type Session} from '../../sim/sim-api.ts';
import type {ReplaySave, UiActions} from '../../ui/ui-api.ts';
import {openContestants, startShow} from '../contestants/contestant-flow.ts';
import {saveJsonFile} from './file-save.ts';
import type {GameApp} from '../game-app.ts';

// Presses waiting for the local player's next input frame.
export interface UiPresses { action: number; exit: number; room: number; extra: number }
export const newUiPresses = (): UiPresses => ({action: 0, exit: 0, room: 0, extra: 0});

// The frame with the UI's presses added (then cleared). Counts cap at 8, as the devices' do.
export function withUiPresses(f: InputFrame, p: UiPresses): InputFrame {
  if (!p.action && !p.exit && !p.room && !p.extra) return f;
  const out = {...f, action: Math.min(8, f.action + p.action), exit: Math.min(8, f.exit + p.exit),
    room: Math.min(8, f.room + p.room), extra: (f.extra | p.extra) & 255};
  p.action = 0; p.exit = 0; p.room = 0; p.extra = 0;
  return out;
}

// A fresh run of the same kind: the route goes back to the contestant's hub (to spend the winnings); practice, Dev
// and editor runs start again. A co-op host takes the whole team back to the lobby instead, and a same-screen team
// goes back to PLAY TOGETHER, still seated.
function restart(app: GameApp): void {
  if (app.coop.toLobby?.() || app.together.again()) return;
  const config = app.world?.config;
  if (!config || config.kind === 'route' || config.kind === 'demo') openContestants(app, config?.kind === 'route');
  else app.startRun({...config});
}

// Z or the view button: flip the arena view for this screen shape, keep the choice on this device, and say it.
function toggleCamera(app: GameApp): void {
  const cam = app.renderer.camera, all = cam.toggle() === 'all';
  app.store.save(cameraChoiceKey, {...cam.choice});
  app.ui.say(!all ? 'Close view follows your player.' : cam.view.portrait ?
    'Full portrait arena. Controls follow the screen.' : 'Full arena view.');
}

function startPractice(app: GameApp, room: string, loadout: string): void {
  const kit = app.rooms.get(room)?.practice.find(l => l.id === loadout);
  app.startRun(practiceConfig(room, 'P1', kit?.health ?? 5, kit?.weapon ?? 'blaster', loadout));
}

// The replay's file name: the room it started in and its length in steps. `npm run replay <file>` plays it back.
export function replayFileName(s: Session): string {
  return `bmbp-replay-${s.config.startRoom.replace(/[^a-z0-9-]/gi, '') || 'room'}-${s.count}.json`;
}

// Save replay: this run's recording so far, on any device. A co-op guest has none (the host records the run).
async function saveReplay(app: GameApp): Promise<ReplaySave> {
  const s = app.coop.role() === 'guest' ? null : app.dev.session?.() ?? null;
  if (!s?.count) return 'empty';
  try {
    return await saveJsonFile(app.deps.win, replayFileName(s), JSON.stringify(s), app.input.touchUsed);
  } catch (error) {
    console.error('Saving the replay failed:', error);
    return 'failed';
  }
}

export function makeUiActions(app: GameApp): UiActions {
  return {
    openContestants: hub => openContestants(app, hub),
    startShow: () => startShow(app),
    saveContestants: r => app.contestants.save(r),
    startPractice: (room, loadout) => startPractice(app, room, loadout),
    resume: () => app.resume(),
    pause: () => app.pause(),
    toTitle: () => app.toTitle(),
    continueRun: () => { app.commands.push({c: 'continue'}); app.ui.close(); app.setMode('play'); },
    playAgain: () => restart(app),
    restart: () => restart(app),
    // A 52in1 round never pauses: the map opens over live play (52in1's clock and the other players go on).
    setMode: mode => { if (mode !== 'menu' || !app.session.active()) app.setMode(mode); },
    setSettings: patch => app.setSettings(patch),
    toggleSound: () => {
      app.setSettings({muted: !app.settings.muted});
      app.ui.say(app.settings.muted ? 'Sound off.' : 'Sound on.'); // M works anywhere: say what it did
    },
    toggleFullscreen: () => app.toggleFullscreen(),
    toggleCamera: () => toggleCamera(app),
    command: c => { app.commands.push(c); },
    roomKey: bit => { app.uiPresses.extra |= (1 << bit) & 255; },
    roomAction: () => { app.uiPresses.room++; },
    perkAction: () => { app.uiPresses.action++; },
    leaveVehicle: () => { app.uiPresses.exit++; },
    // One card on a shared screen: any player's LET'S GO readies the whole team here.
    dismissCard: () => { for (const pid of app.together.localPids()) app.commands.push({c: 'ready', pid}); },
    openDev: () => { app.dev.handle('dev'); },
    openEditor: () => app.editor.open(),
    unlockAudio: () => app.audio.unlock(),
    uiSound: kind => { if (!app.settings.muted) app.audio.ui(kind); },
    saveReplay: () => saveReplay(app),
    openTogether: () => app.together.open(),
    closeTogether: () => app.together.close(),
    startTogether: seats => app.together.start(seats),
  };
}
