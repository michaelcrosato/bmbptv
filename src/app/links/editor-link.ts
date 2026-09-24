// The room editor joins the app here. Its code loads on demand (a separate chunk) the first time it is opened; if
// that fails (usually a game update since the page loaded), the player is offered a reload.
import type {EditorHost, RoomEditorHandle} from '../../editor/editor-api.ts';
import type {GameApp} from '../game-app.ts';
import type {EditorLink} from '../links.ts';

function hostFor(app: GameApp): EditorHost {
  const doc = app.deps.doc;
  return {
    doc, store: app.store, ui: app.ui,
    mode: () => app.mode, setMode: mode => app.setMode(mode), world: () => app.world,
    solo: () => app.coop.role() === 'solo',
    startRun: config => app.startRun(config), advance: steps => app.advance(steps), resume: () => app.resume(),
    toTitle: () => app.toTitle(),
    focusGame: () => doc.getElementById('game')?.focus({preventScroll: true}),
    quiet: () => app.audio.stopVoice(),
  };
}

export function createEditorLink(app: GameApp): EditorLink {
  let editor: RoomEditorHandle | null = null;
  let loading: Promise<RoomEditorHandle | null> | null = null;
  const load = () => loading ??= import('../../editor/editor-api.ts')
    .then(m => (editor = m.createRoomEditor(hostFor(app))))
    .catch((error: unknown) => {
      console.error('Room editor failed to load:', error);
      loading = null;
      app.ui.open('confirm', {title: 'RELOAD THE GAME?', accept: 'Reload', run: () => app.deps.win.location.reload(),
        copy: 'The room editor could not load. The game may have been updated since this page opened.'});
      return null;
    });
  return {
    open: () => { if (editor) editor.open(); else void load().then(e => e?.open()); },
    active: () => editor?.active() ?? false,
    close: () => editor?.close(),
    testing: () => editor?.testing() ?? false,
    frame: dt => editor?.frame(dt),
  };
}
